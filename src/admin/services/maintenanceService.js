import { auth } from '../../firebase/config';
import { callCloudFunction } from '../../services/apiClient';
import { db } from '../../firebase/config';
import {
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';

const ADMIN_ANALYTICS_REF = doc(db, 'adminAnalytics', 'summary');

export const maintenanceService = {
  scanInactiveUsers: async () => {
    try {
      const usersSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'student')));
      const now = new Date();
      const tenDaysAgo = new Date();
      tenDaysAgo.setDate(now.getDate() - 10);

      const inactiveUsers = [];

      usersSnap.forEach((userDoc) => {
        const u = userDoc.data();
        const lastActive = u.lastActive ? new Date(u.lastActive) : null;
        const lastSync = u.lastActivitySync ? new Date(u.lastActivitySync) : null;
        const createdAt = u.createdAt ? new Date(u.createdAt) : null;
        const lastActiveTime = lastActive || lastSync || createdAt || new Date(0);

        if (lastActiveTime < tenDaysAgo) {
          inactiveUsers.push({
            id: userDoc.id,
            name: u.name || 'Student',
            email: u.email,
            lastActive: u.lastActive || u.lastActivitySync || u.createdAt || 'N/A',
            daysInactive: Math.floor((now - lastActiveTime) / (1000 * 60 * 60 * 24)),
          });
        }
      });

      return { success: true, data: inactiveUsers };
    } catch (error) {
      console.error('Error scanning inactive users:', error);
      return { success: false, error: error.message };
    }
  },

  cleanupUsers: async (userIds) => {
    try {
      let deletedCount = 0;

      for (const uid of userIds) {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid));
        await batch.commit();
        deletedCount++;
      }

      await maintenanceService.recalculateAnalytics();

      return { success: true, deletedCount };
    } catch (error) {
      console.error('Error performing cleanup:', error);
      return { success: false, error: error.message };
    }
  },

  /** Reads cached adminAnalytics/summary only (no collection-wide scans). */
  getAnalyticsSummary: async () => {
    try {
      const docSnap = await getDoc(ADMIN_ANALYTICS_REF);
      if (docSnap.exists()) {
        return { success: true, data: docSnap.data() };
      }
      return maintenanceService.recalculateAnalytics();
    } catch (error) {
      console.error('Error getting analytics summary:', error);
      return { success: false, error: error.message };
    }
  },

  /** Triggers server-side rebuild via Cloud Function (admin-only). */
  recalculateAnalytics: async () => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        return { success: false, error: 'Admin authentication required.' };
      }
      const token = await currentUser.getIdToken();
      const response = await callCloudFunction('rebuildAdminAnalytics', {}, token);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Error recalculating analytics:', error);
      return { success: false, error: error.message };
    }
  },
};
