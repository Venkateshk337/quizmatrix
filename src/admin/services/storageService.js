// Storage Service for admin uploads
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { firebaseConfig } from '../../firebase/config'; // Ensure config exported if needed

// Initialize storage (Firebase automatically initializes with app)
const storage = getStorage();

/**
 * Upload a subject image to Firebase Storage.
 * @param {File} file - Image file selected by admin.
 * @returns {Promise<string>} Download URL of the uploaded image.
 */
export const uploadSubjectImage = async (file) => {
  if (!file) return '';
  const timestamp = Date.now();
  const storageRef = ref(storage, `subjectImages/${timestamp}_${file.name}`);
  await uploadBytes(storageRef, file);
  const downloadURL = await getDownloadURL(storageRef);
  return downloadURL;
};

export default { uploadSubjectImage };
