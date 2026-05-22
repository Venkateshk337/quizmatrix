import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { orderQuestionsByIds, pickQuestionsWithSeed } from '../utils/questionShuffle';

const POOLS = 'questionPools';
const CHUNK_QUERY_LIMIT = 20;
const memoryCache = new Map();

const flattenPool = (pool) => ({
  ...pool,
  all: [...(pool.easy || []), ...(pool.medium || []), ...(pool.hard || [])],
});

const loadChunksForSubject = async (subjectId) => {
  const metaRef = doc(db, POOLS, `${subjectId}_meta`);
  const metaSnap = await getDoc(metaRef);

  let version = 1;
  let isDeleted = false;
  if (metaSnap.exists()) {
    const meta = metaSnap.data();
    version = meta.version || 1;
    isDeleted = meta.isDeleted === true;
  }

  const pool = { easy: [], medium: [], hard: [], version, isDeleted };

  const chunkQuery = query(
    collection(db, POOLS),
    where('subjectId', '==', subjectId),
    where('type', '==', 'chunk')
  );
  const chunkSnap = await getDocs(chunkQuery);

  if (!chunkSnap.empty) {
    chunkSnap.forEach((d) => {
      const data = d.data();
      const diff = data.difficulty;
      if (pool[diff] && Array.isArray(data.questions)) {
        pool[diff].push(...data.questions);
      }
    });
    return flattenPool(pool);
  }

  const legacyRef = doc(db, POOLS, subjectId);
  const legacySnap = await getDoc(legacyRef);
  if (legacySnap.exists() && !legacySnap.data().isDeleted) {
    const data = legacySnap.data();
    pool.easy = data.easy || [];
    pool.medium = data.medium || [];
    pool.hard = data.hard || [];
    pool.version = data.version || 1;
  }

  return flattenPool(pool);
};

export const getQuestionPool = async (subjectId, forceRefresh = false) => {
  if (!subjectId) return { easy: [], medium: [], hard: [], version: 1, all: [] };

  const cacheKey = `pool_${subjectId}`;
  if (!forceRefresh && memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  if (!forceRefresh) {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        memoryCache.set(cacheKey, parsed);
        return parsed;
      } catch {
        sessionStorage.removeItem(cacheKey);
      }
    }
  }

  const result = await loadChunksForSubject(subjectId);
  memoryCache.set(cacheKey, result);
  sessionStorage.setItem(cacheKey, JSON.stringify(result));
  return result;
};

export const getQuestionsByIds = async (subjectId, questionIds) => {
  if (!subjectId || !questionIds?.length) return [];
  const pool = await getQuestionPool(subjectId);
  return orderQuestionsByIds(pool.all, questionIds);
};

export const pickRandomFromPool = (pool, difficulty, count, seed) => {
  const orderSeed = seed || `pool_${Date.now()}`;
  return pickQuestionsWithSeed(pool, difficulty, count, orderSeed);
};

export const invalidateQuestionPoolCache = (subjectId) => {
  if (subjectId) {
    memoryCache.delete(`pool_${subjectId}`);
    sessionStorage.removeItem(`pool_${subjectId}`);
  }
};
