import { db } from '../../firebase/config';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, serverTimestamp, orderBy } from 'firebase/firestore';

export const toggleBookmark = async (uid, questionId, subjectId, currentBookmarkId = null) => {
  try {
    if (currentBookmarkId) {
      // Remove bookmark
      await deleteDoc(doc(db, 'bookmarks', currentBookmarkId));
      return { success: true, action: 'removed', bookmarkId: null };
    } else {
      // Add bookmark
      const docRef = await addDoc(collection(db, 'bookmarks'), {
        uid,
        questionId,
        subjectId,
        savedAt: serverTimestamp()
      });
      return { success: true, action: 'added', bookmarkId: docRef.id };
    }
  } catch (error) {
    console.error("Error toggling bookmark:", error);
    return { success: false, error: error.message };
  }
};

export const getUserBookmarks = async (uid) => {
  try {
    const q = query(
      collection(db, 'bookmarks'),
      where('uid', '==', uid)
    );
    const snap = await getDocs(q);
    const bookmarks = [];
    snap.forEach(doc => {
      bookmarks.push({ id: doc.id, ...doc.data() });
    });
    
    // Sort in JS since we can't always guarantee index on uid + savedAt right away
    bookmarks.sort((a, b) => {
      const aTime = a.savedAt?.toMillis() || 0;
      const bTime = b.savedAt?.toMillis() || 0;
      return bTime - aTime;
    });

    return bookmarks;
  } catch (error) {
    console.error("Error fetching bookmarks:", error);
    return [];
  }
};
