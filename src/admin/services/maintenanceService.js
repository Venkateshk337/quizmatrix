import { db } from '../../firebase/config';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  getDocs, 
  query, 
  where, 
  deleteDoc,
  writeBatch
} from 'firebase/firestore';

export const maintenanceService = {
  /**
   * Scans the database for students that have no active premium subscription
   * and have been inactive (both lastActive and lastLogin) for 10 or more days.
   */
  scanInactiveUsers: async () => {
    try {
      const usersSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'student')));
      const now = new Date();
      const tenDaysAgo = new Date();
      tenDaysAgo.setDate(now.getDate() - 10);

      const inactiveUsers = [];

      usersSnap.forEach(userDoc => {
        const u = userDoc.data();
        // Ignore premium users
        if (u.subscription === 'premium') return;

        // Determine inactive dates
        const lastActive = u.lastActive ? new Date(u.lastActive) : null;
        const lastLogin = u.lastLogin ? new Date(u.lastLogin) : null;
        const createdAt = u.createdAt ? new Date(u.createdAt) : null;

        // Check if inactive for 10+ days
        const lastActiveTime = lastActive || lastLogin || createdAt || new Date(0);
        
        if (lastActiveTime < tenDaysAgo) {
          inactiveUsers.push({
            id: userDoc.id,
            name: u.name || 'Student',
            email: u.email,
            lastActive: u.lastActive || u.lastLogin || u.createdAt || 'N/A',
            daysInactive: Math.floor((now - lastActiveTime) / (1000 * 60 * 60 * 24))
          });
        }
      });

      return { success: true, data: inactiveUsers };
    } catch (error) {
      console.error('Error scanning inactive users:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Safely deletes selected inactive users and all of their related sub-records
   * (subscriptions, payments, results, attempts, bookmarks).
   */
  cleanupUsers: async (userIds) => {
    try {
      let deletedCount = 0;

      for (const uid of userIds) {
        const batch = writeBatch(db);

        // 1. Delete user document
        batch.delete(doc(db, 'users', uid));

        // 2. Fetch and delete user results
        const resultsSnap = await getDocs(query(collection(db, 'results'), where('userId', '==', uid)));
        resultsSnap.forEach(d => batch.delete(d.ref));

        // 3. Fetch and delete user subscriptions
        const subsSnap = await getDocs(query(collection(db, 'subscriptions'), where('uid', '==', uid)));
        subsSnap.forEach(d => batch.delete(d.ref));

        // 4. Fetch and delete user payments
        const paymentsSnap = await getDocs(query(collection(db, 'payments'), where('uid', '==', uid)));
        paymentsSnap.forEach(d => batch.delete(d.ref));

        // 5. Fetch and delete user bookmarks
        const bookmarksSnap = await getDocs(query(collection(db, 'bookmarks'), where('uid', '==', uid)));
        bookmarksSnap.forEach(d => batch.delete(d.ref));

        // 6. Commit batch
        await batch.commit();
        deletedCount++;
      }

      // Automatically recalculate platform summary stats after deletion
      await maintenanceService.recalculateAnalytics();

      return { success: true, deletedCount };
    } catch (error) {
      console.error('Error performing cleanup:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Performs a comprehensive query across all collections to precompute
   * operational metrics, difficulty distributions, and subject-wise attempts.
   * Saves the outcome directly to `/analyticsSummary/platform`.
   */
  recalculateAnalytics: async () => {
    try {
      // 1. Fetch raw datasets for heavy precomputation
      const [usersSnap, testsSnap, questionsSnap, resultsSnap, paymentsSnap, subsSnap] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'tests')),
        getDocs(collection(db, 'questions')),
        getDocs(collection(db, 'results')),
        getDocs(collection(db, 'payments')),
        getDocs(collection(db, 'subscriptions'))
      ]);

      const users = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const tests = testsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const questions = questionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const results = resultsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const payments = paymentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const subscriptions = subsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 2. Compute metrics
      const totalUsers = users.length;
      const totalStudents = users.filter(u => u.role === 'student').length;
      const premiumCount = users.filter(u => u.role === 'student' && u.subscription === 'premium').length;

      // Revenue Calculation
      let totalRevenue = 0;
      payments.forEach(p => {
        if (p.paymentStatus === 'Success') {
          totalRevenue += Number(p.amount) || 0;
        }
      });

      // Active Subscriptions
      const activeSubscriptions = subscriptions.filter(s => s.status === 'active').length;

      // Active Exam Takers
      const activeUsersCount = new Set(results.map(r => r.userId)).size;

      // Test attempts statistics
      const testsAttempted = results.length;
      let totalAcc = 0;
      let totalScore = 0;
      results.forEach(r => {
        totalAcc += r.accuracy || 0;
        totalScore += r.score || 0;
      });
      const averageAccuracy = testsAttempted ? Math.round(totalAcc / testsAttempted) : 0;
      const averageScore = testsAttempted ? Math.round(totalScore / testsAttempted) : 0;

      // Question difficulty counts
      let easy = 0, medium = 0, hard = 0;
      questions.forEach(q => {
        const diff = (q.difficulty || 'medium').toLowerCase();
        if (diff === 'easy') easy++;
        else if (diff === 'hard') hard++;
        else medium++;
      });

      // Subject attempts distribution
      const subjectsAttempts = {};
      results.forEach(r => {
        const subject = r.subject || 'Overall';
        subjectsAttempts[subject] = (subjectsAttempts[subject] || 0) + 1;
      });

      // Quality Control Diagnostics (Flagged Questions and Skipped Questions)
      const questionStats = {};
      questions.forEach(q => {
        questionStats[q.id] = { attempts: 0, correct: 0, wrong: 0, skipped: 0, qText: q.question, topic: q.topic || 'General' };
      });

      results.forEach(res => {
        const selected = res.selectedAnswers || {};
        const qIds = res.questionIds || [];

        qIds.forEach(qId => {
          const statsEntry = questionStats[qId];
          if (!statsEntry) return;

          statsEntry.attempts += 1;
          const choice = selected[qId];
          const questionObj = questions.find(q => q.id === qId);

          if (choice === undefined || choice === null) {
            statsEntry.skipped += 1;
          } else if (choice === questionObj?.answer) {
            statsEntry.correct += 1;
          } else {
            statsEntry.wrong += 1;
          }
        });
      });

      const flaggedQuestions = [];
      const mostSkippedQuestions = [];

      Object.entries(questionStats).forEach(([qId, data]) => {
        if (data.attempts < 3) return;
        
        const incorrectPercent = Math.round((data.wrong / data.attempts) * 100);
        const skipPercent = Math.round((data.skipped / data.attempts) * 100);

        if (incorrectPercent >= 60) {
          flaggedQuestions.push({
            id: qId,
            questionText: data.qText,
            topic: data.topic,
            attempts: data.attempts,
            incorrectPercent,
            correct: data.correct,
            wrong: data.wrong
          });
        }

        if (skipPercent >= 35) {
          mostSkippedQuestions.push({
            id: qId,
            questionText: data.qText,
            topic: data.topic,
            attempts: data.attempts,
            skipPercent,
            skipped: data.skipped
          });
        }
      });

      // 3. Assemble operational summary object
      const summaryData = {
        totalUsers,
        totalStudents,
        totalRevenue,
        activeSubscriptions,
        totalTests: tests.length,
        totalQuestions: questions.length,
        testsAttempted,
        averageScore,
        averageAccuracy,
        premiumCount,
        activeUsersCount,
        difficultyCounts: { easy, medium, hard },
        subjectsAttempts,
        flaggedQuestions: flaggedQuestions.sort((a, b) => b.incorrectPercent - a.incorrectPercent),
        mostSkippedQuestions: mostSkippedQuestions.sort((a, b) => b.skipPercent - a.skipPercent),
        updatedAt: new Date().toISOString()
      };

      // 4. Save into Firestore
      await setDoc(doc(db, 'analyticsSummary', 'platform'), summaryData);

      return { success: true, data: summaryData };
    } catch (error) {
      console.error('Error recalculating database analytics:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Retrieves the precomputed analytics summary. If the document does not exist,
   * it triggers a silent recalculation to provision it dynamically.
   */
  getAnalyticsSummary: async () => {
    try {
      const summaryDocRef = doc(db, 'analyticsSummary', 'platform');
      const docSnap = await getDoc(summaryDocRef);

      if (docSnap.exists()) {
        return { success: true, data: docSnap.data() };
      } else {
        // Dynamic fallback provisioning
        console.log('Analytics summary not found. Provisioning dynamic recalculation...');
        const result = await maintenanceService.recalculateAnalytics();
        return result;
      }
    } catch (error) {
      console.error('Error getting analytics summary:', error);
      return { success: false, error: error.message };
    }
  }
};
