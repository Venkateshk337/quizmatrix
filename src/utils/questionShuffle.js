/** Seeded shuffle — reproducible order, no duplicate picks within one exam. */

const seededRandom = (seed) => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(31, h) + seed.charCodeAt(i) | 0;
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};

export const shuffleWithSeed = (items, seed) => {
  const rand = seededRandom(String(seed));
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/** Demo tests: 3 easy, 4 medium, 3 hard — backfill from other buckets when a tier is short. */
export const DEMO_QUESTION_SLOTS = [
  { key: 'easy', count: 3, fallbacks: ['medium', 'hard'] },
  { key: 'medium', count: 4, fallbacks: ['easy', 'hard'] },
  { key: 'hard', count: 3, fallbacks: ['medium', 'easy'] },
];

const dedupeQuestionsById = (items) =>
  [...new Map((items || []).map((q) => [q.id, q])).values()];

export const pickDemoQuestions = (pool, seed) => {
  const buckets = {
    easy: dedupeQuestionsById(pool.easy),
    medium: dedupeQuestionsById(pool.medium),
    hard: dedupeQuestionsById(pool.hard),
  };
  const all = dedupeQuestionsById([
    ...buckets.easy,
    ...buckets.medium,
    ...buckets.hard,
  ]);
  const totalNeeded = DEMO_QUESTION_SLOTS.reduce((sum, s) => sum + s.count, 0);
  if (all.length < totalNeeded) return null;

  const picked = new Set();
  const result = [];
  const rand = seededRandom(String(seed));

  const shuffleAndTake = (candidates, n) => {
    if (n <= 0) return 0;
    const available = candidates.filter((q) => !picked.has(q.id));
    const temp = [...available];
    for (let i = temp.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [temp[i], temp[j]] = [temp[j], temp[i]];
    }
    let taken = 0;
    for (const q of temp) {
      if (taken >= n) break;
      picked.add(q.id);
      result.push(q);
      taken += 1;
    }
    return taken;
  };

  for (const { key, count, fallbacks } of DEMO_QUESTION_SLOTS) {
    let remaining = count;
    remaining -= shuffleAndTake(buckets[key], remaining);
    for (const fb of fallbacks) {
      if (remaining <= 0) break;
      remaining -= shuffleAndTake(buckets[fb], remaining);
    }
    if (remaining > 0) {
      remaining -= shuffleAndTake(all, remaining);
    }
    if (remaining > 0) return null;
  }

  const final = [...result];
  for (let i = final.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [final[i], final[j]] = [final[j], final[i]];
  }
  return final;
};

export const pickQuestionsWithSeed = (pool, difficulty, count, seed) => {
  let source = [];
  if (difficulty === 'mix' || difficulty === 'mixed') {
    source = pool.all || [...pool.easy, ...pool.medium, ...pool.hard];
  } else {
    source = pool[difficulty] || [];
    if (source.length < count) {
      source = pool.all || [...pool.easy, ...pool.medium, ...pool.hard];
    }
  }
  const unique = [...new Map(source.map((q) => [q.id, q])).values()];
  if (unique.length < count) return null;
  return shuffleWithSeed(unique, seed).slice(0, count);
};

export const orderQuestionsByIds = (questions, orderedIds) => {
  const map = new Map(questions.map((q) => [q.id, q]));
  return orderedIds.map((id) => map.get(id)).filter(Boolean);
};
