import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

export const DEFAULT_USER_SETTINGS = {
  pushNotifications: true,
  weeklyStrategyEmail: false,
};

const storageKey = (uid) => `userSettings_${uid}`;

export const loadUserSettings = (uid, firestorePreferences) => {
  const merged = { ...DEFAULT_USER_SETTINGS };

  try {
    const stored = localStorage.getItem(storageKey(uid));
    if (stored) {
      Object.assign(merged, JSON.parse(stored));
    }
  } catch {
    // ignore corrupt local cache
  }

  if (firestorePreferences && typeof firestorePreferences === 'object') {
    Object.assign(merged, firestorePreferences);
  }

  return merged;
};

export const saveUserSettings = async (uid, settings) => {
  const payload = {
    pushNotifications: Boolean(settings.pushNotifications),
    weeklyStrategyEmail: Boolean(settings.weeklyStrategyEmail),
  };

  localStorage.setItem(storageKey(uid), JSON.stringify(payload));

  try {
    await updateDoc(doc(db, 'users', uid), { preferences: payload });
    return { success: true, persisted: 'firestore' };
  } catch (err) {
    console.warn('Could not sync settings to Firestore:', err);
    return { success: true, persisted: 'local', warning: err.message };
  }
};
