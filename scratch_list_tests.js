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

async function listAllTests() {
  console.log("Listing all tests from the 'tests' collection:");
  try {
    const querySnapshot = await getDocs(collection(db, 'tests'));
    if (querySnapshot.empty) {
      console.log("The 'tests' collection is completely empty!");
      return;
    }
    
    querySnapshot.forEach(doc => {
      console.log(`Test ID: ${doc.id} | Data:`, JSON.stringify(doc.data(), null, 2));
    });
  } catch (error) {
    console.error("Failed to query tests:", error);
  }
}

listAllTests();
