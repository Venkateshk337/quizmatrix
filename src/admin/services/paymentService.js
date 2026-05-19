import { db } from '../../firebase/config';
import { 
  collection, 
  getDocs, 
  query,
  orderBy
} from 'firebase/firestore';

const COLLECTION_NAME = 'payments';

export const paymentService = {
  // Get all payments
  getPayments: async () => {
    try {
      const q = query(collection(db, COLLECTION_NAME), orderBy('paymentDate', 'desc'));
      const querySnapshot = await getDocs(q);
      const payments = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      return { success: true, data: payments };
    } catch (error) {
      console.error('Error getting payments:', error);
      return { success: false, error: error.message };
    }
  },

  // Get revenue summary
  getRevenueSummary: async () => {
    try {
      const q = query(collection(db, COLLECTION_NAME));
      const querySnapshot = await getDocs(q);
      let totalRevenue = 0;
      let monthlySubscribers = 0;
      let yearlySubscribers = 0;

      querySnapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.paymentStatus === 'Success') {
          totalRevenue += (data.amount || 0);
          if (data.subscriptionType === 'Monthly') monthlySubscribers++;
          if (data.subscriptionType === 'Yearly') yearlySubscribers++;
        }
      });

      return { 
        success: true, 
        data: {
          totalRevenue,
          monthlySubscribers,
          yearlySubscribers
        } 
      };
    } catch (error) {
      console.error('Error getting revenue summary:', error);
      return { success: false, error: error.message };
    }
  }
};
