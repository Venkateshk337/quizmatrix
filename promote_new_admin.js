// Node Script to upgrade the latest registered user or a specific email to Admin
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, orderBy, limit, getDocs, doc, updateDoc } from 'firebase/firestore';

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

async function promoteLatestUser() {
  console.log("Connecting to Firestore to promote the newest registered user to Admin...");
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(5));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      console.log("No users found in Firestore. Please register a new account in the browser first!");
      return;
    }
    
    console.log("\nRecent users found in your database:");
    const docs = querySnapshot.docs;
    docs.forEach((doc, idx) => {
      const data = doc.data();
      console.log(`[${idx + 1}] Email: ${data.email} | Role: ${data.role} | UID: ${doc.id}`);
    });
    
    // Promote the latest one
    const latestDoc = docs[0];
    const latestData = latestDoc.data();
    
    if (latestData.role === 'admin') {
      console.log(`\n🎉 User ${latestData.email} is already configured as an Admin!`);
      return;
    }
    
    console.log(`\nUpgrading ${latestData.email} (UID: ${latestDoc.id}) to 'admin' role...`);
    const docRef = doc(db, 'users', latestDoc.id);
    await updateDoc(docRef, { role: 'admin' });
    console.log("🎉 SUCCESS! The role was updated to 'admin'.");
    console.log("You can now log out, go to /admin/login, and sign in with this email!");
  } catch (error) {
    console.error("Database operation failed:", error);
  }
}

promoteLatestUser();
