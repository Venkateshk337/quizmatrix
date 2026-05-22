/** Fields stored on users/{uid} — keep document small. */
export const LIGHTWEIGHT_USER_FIELDS = [
  'uid', 'name', 'email', 'username', 'usernameLower', 'role',
  'activeSubjects', 'demoTaken', 'createdAt', 'lastActivitySync', 'provider', 'profilePhoto',
  'preferences',
];

export const pickLightweightUser = (data) => {
  if (!data) return null;
  const out = {};
  LIGHTWEIGHT_USER_FIELDS.forEach((key) => {
    if (data[key] !== undefined) out[key] = data[key];
  });
  return out;
};

/** Merge lightweight profile + analytics for UI (no extra user doc fields). */
export const mergeUserDisplay = (profile, analytics) => ({
  ...profile,
  totalScore: analytics?.totalScore ?? 0,
  testsAttempted: analytics?.testsAttempted ?? 0,
  rewardPoints: analytics?.rewardPoints ?? 0,
  streakCount: analytics?.streakCount ?? 0,
  lastScore: analytics?.lastScore ?? 0,
  lastSubject: analytics?.lastSubject ?? null,
  topicAccuracy: analytics?.topicAccuracy ?? {},
  recommendationCache: analytics?.recommendationCache ?? null,
  currentTest: analytics?.currentTest ?? null,
  nextRankTarget: analytics?.nextRankTarget ?? null,
});
