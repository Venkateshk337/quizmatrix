import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCMXHyNCiN5o1JvinpF74S26d9wpwFE75E",
  authDomain: "quizmatrix-bc2c2.firebaseapp.com",
  projectId: "quizmatrix-bc2c2",
  storageBucket: "quizmatrix-bc2c2.firebasestorage.app",
  messagingSenderId: "148719277028",
  appId: "1:148719277028:web:1270fe178f566986cf752c"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function listAllSubjects() {
  console.log("Listing all subjects:");
  try {
    const querySnapshot = await getDocs(collection(db, 'subjects'));
    if (querySnapshot.empty) {
      console.log("The 'subjects' collection is completely empty!");
      return;
    }
    
    querySnapshot.forEach(doc => {
      console.log(`Subject ID: ${doc.id} | Name: ${doc.data().name} | Price: ${doc.data().monthlyPrice} | isFree: ${doc.data().isFree} | isActive: ${doc.data().isActive}`);
    });
  } catch (error) {
    console.error("Failed to query subjects:", error);
  }
}

listAllSubjects();
