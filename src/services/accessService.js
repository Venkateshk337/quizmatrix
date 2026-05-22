import { invalidateCache } from '../utils/cache';

const profileCacheKey = (uid) => `userProfile_${uid}`;

const isEntryActive = (entry) => {
  if (!entry || entry.status !== 'active') return false;
  if (!entry.expiryDate) return false;
  return new Date(entry.expiryDate) >= new Date();
};

/** Filter expired subjects in memory; server prunes on activity sync. */
export const refreshUserAccess = async (uid, profile) => {
  if (!uid || !profile) return profile;
  const activeSubjects = (profile.activeSubjects || []).filter(isEntryActive);
  return { ...profile, activeSubjects };
};

export const invalidateProfileOnLogin = (uid) => {
  if (!uid) return;
  invalidateCache(profileCacheKey(uid), 'session');
  invalidateCache(`userAnalytics_${uid}`, 'session');
};
