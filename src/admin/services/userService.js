import { db } from '../../firebase/config';
import { 
  collection, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query,
  where
} from 'firebase/firestore';

const COLLECTION_NAME = 'users';

export const userService = {
  // Get all students (role: 'student')
  getStudents: async () => {
    try {
      const q = query(collection(db, COLLECTION_NAME), where('role', '==', 'student'));
      const querySnapshot = await getDocs(q);
      const students = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      return { success: true, data: students };
    } catch (error) {
      console.error('Error getting students:', error);
      return { success: false, error: error.message };
    }
  },

  // Update a student's status (e.g., ban/unban or change subscription)
  updateStudent: async (id, studentData) => {
    try {
      const studentRef = doc(db, COLLECTION_NAME, id);
      await updateDoc(studentRef, {
        ...studentData,
        updatedAt: new Date().toISOString()
      });
      return { success: true };
    } catch (error) {
      console.error('Error updating student:', error);
      return { success: false, error: error.message };
    }
  },

  // Delete a student
  deleteStudent: async (id) => {
    try {
      const studentRef = doc(db, COLLECTION_NAME, id);
      await deleteDoc(studentRef);
      return { success: true };
    } catch (error) {
      console.error('Error deleting student:', error);
      return { success: false, error: error.message };
    }
  }
};
