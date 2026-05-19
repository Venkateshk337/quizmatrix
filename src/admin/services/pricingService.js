// Pricing Service
// Reusable functions for subject pricing operations
import { db } from '../../firebase/config';
import { 
  collection, 
  getDocs, 
  updateDoc, 
  doc, 
  query,
  orderBy
} from 'firebase/firestore';

const SUBJECTS_COLLECTION = 'subjects';

/**
 * Get all subjects with their pricing details
 * @returns {Promise<Array>} Array of subject objects
 */
export const getAllPricing = async () => {
  try {
    const q = query(collection(db, SUBJECTS_COLLECTION), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      name: doc.data().name,
      monthlyPrice: doc.data().monthlyPrice || 0,
      threeMonthPrice: doc.data().threeMonthPrice || 0,
      isFree: doc.data().isFree || false,
      isActive: doc.data().isActive !== undefined ? doc.data().isActive : true
    }));
  } catch (error) {
    console.error('Error fetching pricing:', error);
    throw new Error('Failed to fetch pricing');
  }
};

/**
 * Update pricing for a specific subject
 * @param {string} subjectId - Subject document ID
 * @param {Object} pricingData - Updated pricing data (monthlyPrice, threeMonthPrice, isFree, isActive)
 * @returns {Promise<void>}
 */
export const updatePricing = async (subjectId, pricingData) => {
  try {
    const docRef = doc(db, SUBJECTS_COLLECTION, subjectId);
    await updateDoc(docRef, pricingData);
  } catch (error) {
    console.error('Error updating pricing:', error);
    throw new Error('Failed to update pricing');
  }
};
