import { initializeApp } from 'firebase/app';
import { getFirestore, doc, updateDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCMXHyNCiN5o1JvinpF74S26d9wpwFE75E",
  authorDomain: "quizmatrix-bc2c2.firebaseapp.com",
  projectId: "quizmatrix-bc2c2",
  storageBucket: "quizmatrix-bc2c2.firebasestorage.app",
  messagingSenderId: "148719277028",
  appId: "1:148719277028:web:1270fe178f566986cf752c"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function setMathSampleTest() {
  console.log("Updating test 'X3Yp5uWOQme9YpvqSmRt' to be an explicit sample test...");
  try {
    const testRef = doc(db, 'tests', 'X3Yp5uWOQme9YpvqSmRt');
    await updateDoc(testRef, {
      isSample: true
    });
    console.log("Success! Document 'X3Yp5uWOQme9YpvqSmRt' has been marked as a sample test in Firestore!");
  } catch (error) {
    console.error("Failed to update test:", error);
  }
}

setMathSampleTest();
