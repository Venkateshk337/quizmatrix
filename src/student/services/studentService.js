import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { getCached, setCached } from '../../utils/cache';

const profileCacheKey = (uid) => `userProfile_${uid}`;

export const getStudentData = async (uid, cachedProfile = null) => {
  if (!uid) return null;
  if (cachedProfile) return cachedProfile;

  const cached = getCached(profileCacheKey(uid), 10 * 60 * 1000, 'session');
  if (cached) return cached;

  const docRef = doc(db, 'users', uid);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = { id: docSnap.id, ...docSnap.data() };
    setCached(profileCacheKey(uid), data, 'session');
    return data;
  }
  return null;
};

const isActiveSubscription = (subscription) => {
  if (!subscription || subscription.status !== 'active') return false;
  if (!subscription.expiryDate) return false;
  return new Date(subscription.expiryDate) >= new Date();
};

/** Uses activeSubjects on user doc — no payment collection queries. */
export const getUserSubscriptions = async (uid, userProfile = null) => {
  if (!uid) return [];
  const userData = userProfile || await getStudentData(uid);
  if (!userData?.activeSubjects) return [];
  return userData.activeSubjects
    .filter(isActiveSubscription)
    .sort((a, b) => new Date(b.expiryDate).getTime() - new Date(a.expiryDate).getTime());
};

export const isUserSubscribedForSubject = async (uid, subjectId, userProfile = null) => {
  if (!uid || !subjectId) return false;

  const accessSnap = await getDoc(doc(db, 'userAccess', `${uid}_${subjectId}`));
  if (accessSnap.exists()) {
    const access = accessSnap.data();
    if (access.active === true && access.expiresAt && new Date(access.expiresAt) >= new Date()) {
      return true;
    }
  }

  const subscriptions = await getUserSubscriptions(uid, userProfile);
  return subscriptions.some(
    (sub) => sub.subjectId === subjectId || sub.subjectId === 'all'
  );
};

const getDemoTakenMap = (userData) => {
  const demoTaken = { ...(userData?.demoTaken || {}) };
  const legacy = userData?.demoUsed || {};
  Object.keys(legacy).forEach((subjectId) => {
    if (!demoTaken[subjectId]) demoTaken[subjectId] = true;
  });
  return demoTaken;
};

export const hasDemoTakenForSubject = (userData, subjectId) => {
  if (!userData || !subjectId) return false;
  return getDemoTakenMap(userData)[subjectId] === true;
};

export const getDemoAttemptForSubject = async (uid, subjectId, userProfile = null) => {
  if (!uid || !subjectId) return null;
  const data = userProfile || await getStudentData(uid);
  if (getDemoTakenMap(data)[subjectId]) {
    return { demoCompleted: true, subjectId };
  }
  return null;
};

/** Streak stored in userAnalytics — max one write per day. */
export const updateStreak = async (uid, analytics = null) => {
  if (!uid) return;
  const analyticsRef = doc(db, 'userAnalytics', uid);
  let data = analytics || {};
  if (!analytics) {
    const analyticsSnap = await getDoc(analyticsRef);
    data = analyticsSnap.exists() ? analyticsSnap.data() : {};
  }
  const lastStreakDate = data.lastStreakDate;
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  if (lastStreakDate === todayStr) return data.streakCount || 0;

  let newStreak = data.streakCount || 0;
  if (lastStreakDate) {
    const last = new Date(lastStreakDate);
    last.setHours(0, 0, 0, 0);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((today - last) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) newStreak += 1;
    else if (diffDays > 1) newStreak = 1;
  } else {
    newStreak = 1;
  }

  await setDoc(analyticsRef, {
    streakCount: newStreak,
    lastStreakDate: todayStr,
    updatedAt: now.toISOString(),
  }, { merge: true });

  return newStreak;
};

export const saveDemoAttempt = async () => null;
