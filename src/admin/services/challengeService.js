// Challenge Service
// Reusable functions for daily challenge CRUD operations
import { db } from '../../firebase/config';
import { 
  collection, 
  addDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  where,
  orderBy,
  getDoc
} from 'firebase/firestore';

const CHALLENGES_COLLECTION = 'dailyChallenges';

/**
 * Get all daily challenges
 * @returns {Promise<Array>} Array of challenge objects
 */
export const getAllChallenges = async () => {
  try {
    const q = query(collection(db, CHALLENGES_COLLECTION), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error('Error fetching challenges:', error);
    throw new Error('Failed to fetch challenges');
  }
};

/**
 * Get challenges by subject
 * @param {string} subjectId - Subject ID
 * @returns {Promise<Array>} Array of challenge objects
 */
export const getChallengesBySubject = async (subjectId) => {
  try {
    const q = query(
      collection(db, CHALLENGES_COLLECTION),
      where('subject', '==', subjectId)
    );
    const querySnapshot = await getDocs(q);
    const challenges = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    return challenges.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime();
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching challenges by subject:', error);
    throw new Error('Failed to fetch challenges');
  }
};

/**
 * Get a single challenge by ID
 * @param {string} challengeId - Challenge document ID
 * @returns {Promise<Object>} Challenge object
 */
export const getChallengeById = async (challengeId) => {
  try {
    const docRef = doc(db, CHALLENGES_COLLECTION, challengeId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    throw new Error('Challenge not found');
  } catch (error) {
    console.error('Error fetching challenge:', error);
    throw new Error('Failed to fetch challenge');
  }
};

/**
 * Create a new challenge
 * @param {Object} challengeData - Challenge object
 * @returns {Promise<Object>} Created challenge with ID
 */
export const createChallenge = async (challengeData) => {
  try {
    const docRef = await addDoc(collection(db, CHALLENGES_COLLECTION), {
      ...challengeData,
      createdAt: new Date()
    });
    return { id: docRef.id, ...challengeData };
  } catch (error) {
    console.error('Error creating challenge:', error);
    throw new Error('Failed to create challenge');
  }
};

/**
 * Update an existing challenge
 * @param {string} challengeId - Challenge document ID
 * @param {Object} challengeData - Updated challenge data
 * @returns {Promise<void>}
 */
export const updateChallenge = async (challengeId, challengeData) => {
  try {
    const docRef = doc(db, CHALLENGES_COLLECTION, challengeId);
    await updateDoc(docRef, challengeData);
  } catch (error) {
    console.error('Error updating challenge:', error);
    throw new Error('Failed to update challenge');
  }
};

/**
 * Delete a challenge
 * @param {string} challengeId - Challenge document ID
 * @returns {Promise<void>}
 */
export const deleteChallenge = async (challengeId) => {
  try {
    const docRef = doc(db, CHALLENGES_COLLECTION, challengeId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting challenge:', error);
    throw new Error('Failed to delete challenge');
  }
};
