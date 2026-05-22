// Subject Service
// Reusable functions for subject CRUD operations
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    orderBy,
    query,
    setDoc,
    updateDoc
} from 'firebase/firestore';
import { db } from '../../firebase/config';

const SUBJECTS_COLLECTION = 'subjects';
const SUBJECTS_CACHE_KEY = 'subjectsCache';

export const invalidateSubjectsCache = () => {
  localStorage.removeItem(SUBJECTS_CACHE_KEY);
};

/**
 * Get all subjects from Firestore
 * @returns {Promise<Array>} Array of subject objects
 */
export const getAllSubjects = async (forceRefresh = false) => {
  try {
    if (!forceRefresh) {
      const cachedData = localStorage.getItem(SUBJECTS_CACHE_KEY);
      if (cachedData) {
        const { timestamp, subjects } = JSON.parse(cachedData);
        if (Date.now() - timestamp < 60 * 60 * 1000) {
          return subjects;
        }
      }
    }

    const q = query(collection(db, SUBJECTS_COLLECTION), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    const subjects = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    localStorage.setItem(SUBJECTS_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), subjects }));
    return subjects;
  } catch (error) {
    console.error('Error fetching subjects:', error);
    throw new Error('Failed to fetch subjects');
  }
};

/**
 * Get active subjects
 * @returns {Promise<Array>} Array of active subject objects
 */
export const getActiveSubjects = async () => {
  try {
    const allSubjects = await getAllSubjects();
    // Support multiple possible admin flags used historically for "active" subjects
    return allSubjects.filter(sub =>
      !sub?.isDeleted &&
      (sub?.isActive === true ||
      sub?.active === true ||
      sub?.published === true ||
      (typeof sub?.status === 'string' && sub.status.toLowerCase() === 'active'))
    );
  } catch (error) {
    console.error('Error fetching active subjects:', error);
    throw new Error('Failed to fetch active subjects');
  }
};

/**
 * Get a single subject by ID
 * @param {string} subjectId - Subject document ID
 * @returns {Promise<Object>} Subject object
 */
export const getSubjectById = async (subjectId) => {
  try {
    const docRef = doc(db, SUBJECTS_COLLECTION, subjectId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    throw new Error('Subject not found');
  } catch (error) {
    console.error('Error fetching subject:', error);
    throw new Error('Failed to fetch subject');
  }
};

/**
 * Create a new subject
 * @param {Object} subjectData - Subject object
 * @param {string} [customId] - Optional custom Document ID
 * @returns {Promise<Object>} Created subject with ID
 */
export const createSubject = async (subjectData, customId = null) => {
  try {
    const data = {
      ...subjectData,
      createdAt: new Date()
    };
    
    if (customId && customId.trim()) {
      const docRef = doc(db, SUBJECTS_COLLECTION, customId.trim());
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        throw new Error('Subject Document ID already exists');
      }
      await setDoc(docRef, data);
      invalidateSubjectsCache();
      return { id: customId.trim(), ...subjectData };
    } else {
      const docRef = await addDoc(collection(db, SUBJECTS_COLLECTION), data);
      invalidateSubjectsCache();
      return { id: docRef.id, ...subjectData };
    }
  } catch (error) {
    console.error('Error creating subject:', error);
    throw error;
  }
};

/**
 * Update an existing subject
 * @param {string} subjectId - Subject document ID
 * @param {Object} subjectData - Updated subject data
 * @returns {Promise<void>}
 */
export const updateSubject = async (subjectId, subjectData) => {
  try {
    const docRef = doc(db, SUBJECTS_COLLECTION, subjectId);
    await updateDoc(docRef, subjectData);
    invalidateSubjectsCache();
  } catch (error) {
    console.error('Error updating subject:', error);
    throw new Error('Failed to update subject');
  }
};

/**
 * Delete a subject
 * @param {string} subjectId - Subject document ID
 * @returns {Promise<void>}
 */
export const deleteSubject = async (subjectId) => {
  try {
    const docRef = doc(db, SUBJECTS_COLLECTION, subjectId);
    await updateDoc(docRef, {
      isDeleted: true,
      archivedAt: new Date().toISOString(),
      isActive: false,
    });
    invalidateSubjectsCache();
  } catch (error) {
    console.error('Error deleting subject:', error);
    throw new Error('Failed to delete subject');
  }
};
