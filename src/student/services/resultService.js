import { db } from '../../firebase/config';
import { collection, addDoc, doc, updateDoc, getDoc, increment, query, where, getDocs } from 'firebase/firestore';

export const submitTestResult = async (userId, testId, subjectId, scoreData) => {
  if (!userId || !testId) throw new Error("Invalid parameters");

  const {
    score,
    correctAnswers,
    wrongAnswers,
    skippedAnswers,
    accuracy,
    timeTaken,
    totalQuestions,
    totalMarks
  } = scoreData;

  const resultRef = await addDoc(collection(db, 'results'), {
    userId,
    testId,
    subjectId,
    score,
    correctAnswers,
    wrongAnswers,
    skippedAnswers,
    accuracy,
    timeTaken,
    totalQuestions,
    totalMarks,
    selectedAnswers: scoreData.selectedAnswers || {},
    isCustomTest: scoreData.isCustomTest || false,
    cleared: false,
    submittedAt: new Date().toISOString()
  });

  // 2. Update user statistics
  const userRef = doc(db, 'users', userId);
  const userDoc = await getDoc(userRef);
  let studentName = 'Student';
  
  if (userDoc.exists()) {
    const uData = userDoc.data();
    studentName = uData.name || 'Student';
    const userEmail = uData.email || '';
    
    // Query subscription status securely
    const subscriptionsQuery = query(
      collection(db, 'subscriptions'),
      where('uid', '==', userId),
      where('status', '==', 'active')
    );
    const subSnap = await getDocs(subscriptionsQuery);
    const isSubscribed = !subSnap.empty || userEmail === 'peddu2004@gmail.com' || uData.role === 'admin';
    
    // Add logic for reward points based on performance (e.g., full marks = 20 pts, >80% = 10 pts, normal = 5 pts)
    let pointsToAdd = 5; // Base points for attempting
    const percentage = (score / totalMarks) * 100;
    
    if (percentage === 100) pointsToAdd += 15;
    else if (percentage >= 80) pointsToAdd += 5;

    const updates = {
      totalScore: increment(score),
      testsAttempted: increment(1),
      rewardPoints: increment(pointsToAdd)
    };

    if (!isSubscribed) {
      updates.trialTestsTaken = increment(1);
    }

    await updateDoc(userRef, updates);
  }

  // 3. Automated Leaderboard Sync (No manual update allowed, secure DB verification)
  try {
    const subjectRef = doc(db, 'subjects', subjectId);
    const subjectDoc = await getDoc(subjectRef);
    const subjectName = subjectDoc.exists() ? subjectDoc.data().name : 'Maths';

    // Query if an entry already exists for this user and subject on the leaderboard
    const leaderQuery = query(
      collection(db, 'leaderboard'),
      where('uid', '==', userId),
      where('subjectId', '==', subjectId)
    );
    const leaderSnap = await getDocs(leaderQuery);

    const newLeaderEntry = {
      uid: userId,
      studentName,
      subject: subjectName,
      subjectId,
      score,
      accuracy,
      timeTaken,
      timestamp: new Date().toISOString()
    };

    if (leaderSnap.empty) {
      // Create new leaderboard record
      await addDoc(collection(db, 'leaderboard'), newLeaderEntry);
    } else {
      // Existing entry found - check ranking logic to determine if new attempt is superior
      const existingDoc = leaderSnap.docs[0];
      const existing = existingDoc.data();

      // Tie-breaker priority:
      // 1. Higher Score
      // 2. Higher Accuracy
      // 3. Less Time Taken
      // 4. Latest Test Submission
      let isNewBetter = false;
      if (score > existing.score) {
        isNewBetter = true;
      } else if (score === existing.score) {
        if (accuracy > existing.accuracy) {
          isNewBetter = true;
        } else if (accuracy === existing.accuracy) {
          if (timeTaken < existing.timeTaken) {
            isNewBetter = true;
          } else if (timeTaken === existing.timeTaken) {
            isNewBetter = true; // more recent is better
          }
        }
      }

      if (isNewBetter) {
        await updateDoc(existingDoc.ref, newLeaderEntry);
      }
    }
  } catch (err) {
    console.error('Failed to sync leaderboard on test submission:', err);
  }

  return resultRef.id;
};
