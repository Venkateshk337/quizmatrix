import { callCloudFunction } from '../services/apiClient';

const ACTIVITY_SYNC_KEY = 'lastActivitySync';
const MS_24H = 24 * 60 * 60 * 1000;

export const shouldSyncActivity = () => {
  const last = localStorage.getItem(ACTIVITY_SYNC_KEY);
  if (!last) return true;
  const elapsed = Date.now() - Number(last);
  return elapsed >= MS_24H;
};

export const markActivitySynced = () => {
  localStorage.setItem(ACTIVITY_SYNC_KEY, String(Date.now()));
};

export const pingUserActivity = async (currentUser) => {
  if (!currentUser || !shouldSyncActivity()) return;
  try {
    const token = await currentUser.getIdToken();
    await callCloudFunction('updateUserActivity', {}, token);
    markActivitySynced();
  } catch (e) {
    console.warn('Activity sync skipped:', e.message);
  }
};
