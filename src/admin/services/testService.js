// Test Service
// Reusable functions for test CRUD operations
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
  getDoc,
  setDoc
} from 'firebase/firestore';

const TESTS_COLLECTION = 'tests';

/**
 * Get all tests from Firestore
 * @returns {Promise<Array>} Array of test objects
 */
export const getAllTests = async () => {
  try {
    const q = query(collection(db, TESTS_COLLECTION), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error('Error fetching tests:', error);
    throw new Error('Failed to fetch tests');
  }
};

/**
 * Get tests by difficulty level
 * @param {string} difficulty - easy, medium, or hard
 * @returns {Promise<Array>} Array of filtered tests
 */
export const getTestsByDifficulty = async (difficulty) => {
  try {
    const q = query(
      collection(db, TESTS_COLLECTION),
      where('difficulty', '==', difficulty)
    );
    const querySnapshot = await getDocs(q);
    const tests = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    return tests.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime();
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching tests by difficulty:', error);
    throw new Error('Failed to fetch tests by difficulty');
  }
};

/**
 * Get tests by subject
 * @param {string} subject - Subject ID
 * @returns {Promise<Array>} Array of filtered tests
 */
export const getTestsBySubject = async (subject) => {
  try {
    const q = query(
      collection(db, TESTS_COLLECTION),
      where('subject', '==', subject)
    );
    const querySnapshot = await getDocs(q);
    const tests = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    return tests.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime();
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching tests by subject:', error);
    throw new Error('Failed to fetch tests by subject');
  }
};

/**
 * Get a single test by ID
 * @param {string} testId - Test document ID
 * @returns {Promise<Object>} Test object
 */
export const getTestById = async (testId) => {
  try {
    const docRef = doc(db, TESTS_COLLECTION, testId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    throw new Error('Test not found');
  } catch (error) {
    console.error('Error fetching test:', error);
    throw new Error('Failed to fetch test');
  }
};

/**
 * Create a new test
 * @param {Object} testData - Test object with all fields
 * @param {string} [customId] - Optional custom Document ID
 * @returns {Promise<Object>} Created test with ID
 */
export const createTest = async (testData, customId = null) => {
  try {
    const data = {
      ...testData,
      createdAt: new Date()
    };
    
    if (customId && customId.trim()) {
      const docRef = doc(db, TESTS_COLLECTION, customId.trim());
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        throw new Error('Test Document ID already exists');
      }
      await setDoc(docRef, data);
      return { id: customId.trim(), ...testData };
    } else {
      const docRef = await addDoc(collection(db, TESTS_COLLECTION), data);
      return { id: docRef.id, ...testData };
    }
  } catch (error) {
    console.error('Error creating test:', error);
    throw error;
  }
};

/**
 * Update an existing test
 * @param {string} testId - Test document ID
 * @param {Object} testData - Updated test data
 * @returns {Promise<void>}
 */
export const updateTest = async (testId, testData) => {
  try {
    const docRef = doc(db, TESTS_COLLECTION, testId);
    await updateDoc(docRef, testData);
  } catch (error) {
    console.error('Error updating test:', error);
    throw new Error('Failed to update test');
  }
};

/**
 * Delete a test
 * @param {string} testId - Test document ID
 * @returns {Promise<void>}
 */
export const deleteTest = async (testId) => {
  try {
    const docRef = doc(db, TESTS_COLLECTION, testId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting test:', error);
    throw new Error('Failed to delete test');
  }
};

/**
 * Search tests by name
 * @param {string} searchTerm - Search term
 * @returns {Promise<Array>} Array of matching tests
 */
export const searchTests = async (searchTerm) => {
  try {
    const allTests = await getAllTests();
    const filtered = allTests.filter(test =>
      test.testName.toLowerCase().includes(searchTerm.toLowerCase())
    );
    return filtered;
  } catch (error) {
    console.error('Error searching tests:', error);
    throw new Error('Failed to search tests');
  }
};

/**
 * Calculate total marks from question IDs
 * @param {Array<string>} questionIds - Array of question IDs
 * @returns {Promise<number>} Total marks
 */
export const calculateTotalMarks = async (questionIds) => {
  try {
    // This would need to fetch questions and sum their marks
    // For now, return 0 as placeholder
    return 0;
  } catch (error) {
    console.error('Error calculating total marks:', error);
    throw new Error('Failed to calculate total marks');
  }
};
