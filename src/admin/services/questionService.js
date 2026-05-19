// Question Service
// Reusable functions for question CRUD operations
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
  orderBy 
} from 'firebase/firestore';

const QUESTIONS_COLLECTION = 'questions';

/**
 * Get all questions from Firestore
 * @returns {Promise<Array>} Array of question objects
 */
export const getAllQuestions = async () => {
  try {
    const q = query(collection(db, QUESTIONS_COLLECTION), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error('Error fetching questions:', error);
    throw new Error('Failed to fetch questions');
  }
};

/**
 * Get questions by difficulty level
 * @param {string} difficulty - easy, medium, or hard
 * @returns {Promise<Array>} Array of filtered questions
 */
export const getQuestionsByDifficulty = async (difficulty) => {
  try {
    const q = query(
      collection(db, QUESTIONS_COLLECTION),
      where('difficulty', '==', difficulty)
    );
    const querySnapshot = await getDocs(q);
    const results = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    return results.sort((a, b) => {
      const timeA = a.createdAt?.toMillis?.() || new Date(a.createdAt).getTime() || 0;
      const timeB = b.createdAt?.toMillis?.() || new Date(b.createdAt).getTime() || 0;
      return timeB - timeA; // desc
    });
  } catch (error) {
    console.error('Error fetching questions by difficulty:', error);
    throw new Error('Failed to fetch questions by difficulty');
  }
};

/**
 * Get questions by topic
 * @param {string} topic - Topic name
 * @returns {Promise<Array>} Array of filtered questions
 */
export const getQuestionsByTopic = async (topic) => {
  try {
    const q = query(
      collection(db, QUESTIONS_COLLECTION),
      where('topic', '==', topic)
    );
    const querySnapshot = await getDocs(q);
    const results = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    return results.sort((a, b) => {
      const timeA = a.createdAt?.toMillis?.() || new Date(a.createdAt).getTime() || 0;
      const timeB = b.createdAt?.toMillis?.() || new Date(b.createdAt).getTime() || 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching questions by topic:', error);
    throw new Error('Failed to fetch questions by topic');
  }
};

/**
 * Get questions by subject
 * @param {string} subject - Subject ID
 * @returns {Promise<Array>} Array of filtered questions
 */
export const getQuestionsBySubject = async (subject) => {
  try {
    const q = query(
      collection(db, QUESTIONS_COLLECTION),
      where('subject', '==', subject)
    );
    const querySnapshot = await getDocs(q);
    const results = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    return results.sort((a, b) => {
      const timeA = a.createdAt?.toMillis?.() || new Date(a.createdAt).getTime() || 0;
      const timeB = b.createdAt?.toMillis?.() || new Date(b.createdAt).getTime() || 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching questions by subject:', error);
    throw new Error('Failed to fetch questions by subject');
  }
};

/**
 * Get a single question by ID
 * @param {string} questionId - Question document ID
 * @returns {Promise<Object>} Question object
 */
export const getQuestionById = async (questionId) => {
  try {
    const docRef = doc(db, QUESTIONS_COLLECTION, questionId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    throw new Error('Question not found');
  } catch (error) {
    console.error('Error fetching question:', error);
    throw new Error('Failed to fetch question');
  }
};

/**
 * Create a new question
 * @param {Object} questionData - Question object with all fields
 * @returns {Promise<Object>} Created question with ID
 */
export const createQuestion = async (questionData) => {
  try {
    const docRef = await addDoc(collection(db, QUESTIONS_COLLECTION), {
      ...questionData,
      createdAt: new Date()
    });
    return { id: docRef.id, ...questionData };
  } catch (error) {
    console.error('Error creating question:', error);
    throw new Error('Failed to create question');
  }
};

/**
 * Update an existing question
 * @param {string} questionId - Question document ID
 * @param {Object} questionData - Updated question data
 * @returns {Promise<void>}
 */
export const updateQuestion = async (questionId, questionData) => {
  try {
    const docRef = doc(db, QUESTIONS_COLLECTION, questionId);
    await updateDoc(docRef, questionData);
  } catch (error) {
    console.error('Error updating question:', error);
    throw new Error('Failed to update question');
  }
};

/**
 * Delete a question
 * @param {string} questionId - Question document ID
 * @returns {Promise<void>}
 */
export const deleteQuestion = async (questionId) => {
  try {
    const docRef = doc(db, QUESTIONS_COLLECTION, questionId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting question:', error);
    throw new Error('Failed to delete question');
  }
};

/**
 * Bulk delete questions
 * @param {Array<string>} questionIds - Array of question IDs to delete
 * @returns {Promise<void>}
 */
export const bulkDeleteQuestions = async (questionIds) => {
  try {
    const deletePromises = questionIds.map(id => deleteQuestion(id));
    await Promise.all(deletePromises);
  } catch (error) {
    console.error('Error bulk deleting questions:', error);
    throw new Error('Failed to delete questions');
  }
};

/**
 * Search questions by text
 * @param {string} searchTerm - Search term
 * @returns {Promise<Array>} Array of matching questions
 */
export const searchQuestions = async (searchTerm) => {
  try {
    const allQuestions = await getAllQuestions();
    const filtered = allQuestions.filter(q =>
      q.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.topic.toLowerCase().includes(searchTerm.toLowerCase())
    );
    return filtered;
  } catch (error) {
    console.error('Error searching questions:', error);
    throw new Error('Failed to search questions');
  }
};
