/**
 * Single source of truth for role-based access (no hardcoded emails).
 */

export const isAdmin = (userData) => userData?.role === 'admin';

export const hasActiveSubscription = (subscriptions, subjectId = null) => {
  if (!subscriptions?.length) return false;
  const now = new Date();
  return subscriptions.some((sub) => {
    if (sub.status !== 'active') return false;
    if (!sub.expiryDate || new Date(sub.expiryDate) < now) return false;
    if (!subjectId) return true;
    return sub.subjectId === subjectId || sub.subjectId === 'all';
  });
};

export const hasSubjectAccess = (userData, subscriptions, subjectId, subjectIsFree = false) => {
  if (isAdmin(userData)) return true;
  if (subjectIsFree) return true;
  return hasActiveSubscription(subscriptions, subjectId);
};
