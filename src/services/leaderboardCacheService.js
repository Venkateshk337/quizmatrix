import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { CACHE_TTL } from '../constants/cacheTTL';
import { getCached, setCached } from '../utils/cache';

const CACHE_KEY = 'leaderboard_cache_all';

export const getCachedLeaderboard = async (activeSubjectIds, forceRefresh = false) => {
  if (!forceRefresh) {
    const cached = getCached(CACHE_KEY, CACHE_TTL.LEADERBOARD_MS, 'session');
    if (cached) return cached;
  }

  const entries = [];
  for (const subjectId of activeSubjectIds) {
    const snap = await getDoc(doc(db, 'leaderboard_cache', subjectId));
    if (!snap.exists()) continue;
    const top10 = snap.data().top10 || [];
    top10.forEach((entry, index) => {
      entries.push({
        id: `${subjectId}_${entry.uid}_${index}`,
        subjectId,
        ...entry,
      });
    });
  }

  setCached(CACHE_KEY, entries, 'session');
  return entries;
};

export const invalidateLeaderboardCache = () => {
  sessionStorage.removeItem(CACHE_KEY);
};
