import { db, auth } from '../firebase/config';
import { collection, addDoc } from 'firebase/firestore';

/**
 * Audit Logger Service
 * Registers security, admin actions, and student submissions in Firestore.
 * 
 * @param {string} action The category of event (e.g. 'Add Question', 'Test Submitted')
 * @param {object} details Optional diagnostic details associated with the event
 */
export const logActivity = async (action, details = {}) => {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    const logData = {
      uid: currentUser.uid,
      email: currentUser.email || 'N/A',
      action,
      details,
      timestamp: new Date().toISOString()
    };

    await addDoc(collection(db, 'activityLogs'), logData);
  } catch (err) {
    console.error('Audit Log failed to write:', err);
  }
};
