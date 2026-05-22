/** Cache TTL values (milliseconds) — avoid stale data with bounded freshness. */
export const CACHE_TTL = {
  PRICING_MS: 10 * 60 * 1000,       // 10 min — busted early when adminConfig/pricing updatedAt changes
  LEADERBOARD_MS: 7 * 60 * 1000,    // 7 min
  USER_ANALYTICS_MS: 5 * 60 * 1000, // 5 min
  SUBJECTS_MS: 60 * 60 * 1000,      // 1 hour
  PROFILE_SESSION_MS: 10 * 60 * 1000, // refresh on login; session cap 10 min
};
