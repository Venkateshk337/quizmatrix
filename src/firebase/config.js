import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: "AIzaSyCMXHyNCiN5o1JvinpF74S26d9wpwFE75E",
  authDomain: "quizmatrix-bc2c2.firebaseapp.com",
  projectId: "quizmatrix-bc2c2",
  storageBucket: "quizmatrix-bc2c2.firebasestorage.app",
  messagingSenderId: "1039782840208",
  appId: "1:1039782840208:web:6523be8e3e51629bc41515",
  measurementId: "G-ZQKMLGRXDN"
};

// Initialize Firebase (reuse app on Vite HMR reload)
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Initialize Firebase Authentication
const auth = getAuth(app);

// Firestore: init once (HMR-safe); memory cache in dev, multi-tab persistence in prod
const initFirestore = () => {
  if (import.meta.hot?.data?.db) {
    return import.meta.hot.data.db;
  }
  try {
    const instance = import.meta.env.DEV
      ? initializeFirestore(app, { localCache: memoryLocalCache() })
      : initializeFirestore(app, {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        });
    if (import.meta.hot) {
      import.meta.hot.data.db = instance;
    }
    return instance;
  } catch {
    return getFirestore(app);
  }
};

const db = initFirestore();

// Initialize Firebase Cloud Functions
const functions = getFunctions(app, 'us-central1');

// Export auth, db, and functions for use in other files
export { auth, db, functions };



