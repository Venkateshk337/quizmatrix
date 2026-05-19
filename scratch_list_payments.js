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

async function listAllPayments() {
  console.log("Listing all payments from the 'payments' collection:");
  try {
    const querySnapshot = await getDocs(collection(db, 'payments'));
    if (querySnapshot.empty) {
      console.log("The 'payments' collection is completely empty!");
      return;
    }
    
    querySnapshot.forEach(doc => {
      console.log(`Payment ID: ${doc.id} | Amount: ${doc.data().amount} | Subject: ${doc.data().subjectName} | Status: ${doc.data().paymentStatus} | Date: ${doc.data().paymentDate?.toDate ? doc.data().paymentDate.toDate() : doc.data().paymentDate}`);
    });
  } catch (error) {
    console.error("Failed to query payments:", error);
  }
}

listAllPayments();
