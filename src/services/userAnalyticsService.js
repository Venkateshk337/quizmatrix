import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { CACHE_TTL } from '../constants/cacheTTL';
import { getCached, setCached, invalidateCache } from '../utils/cache';

const cacheKey = (uid) => `userAnalytics_${uid}`;
const TTL = CACHE_TTL.USER_ANALYTICS_MS;

export const getUserAnalytics = async (uid, forceRefresh = false) => {
  if (!uid) return null;
  if (!forceRefresh) {
    const cached = getCached(cacheKey(uid), TTL, 'session');
    if (cached) return cached;
  }

  const snap = await getDoc(doc(db, 'userAnalytics', uid));
  const data = snap.exists() ? snap.data() : {
    totalScore: 0,
    testsAttempted: 0,
    rewardPoints: 0,
    streakCount: 0,
    recommendationCache: { difficulty: 'medium', weakTopics: [] },
  };
  setCached(cacheKey(uid), data, 'session');
  return data;
};

export const invalidateUserAnalyticsCache = (uid) => {
  if (uid) invalidateCache(cacheKey(uid), 'session');
};
