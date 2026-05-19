// Admin Authentication Context
// Manages admin authentication state across the application
import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../firebase/config';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut, 
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import { db } from '../firebase/config';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import PageLoader from '../components/shared/PageLoader';

// Create the authentication context
const AuthContext = createContext();

// Custom hook to use the auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// AuthProvider component to wrap the application
export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Login function
  const login = async (email, password) => {
    try {
      setError(null);
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Fetch user role data from Firestore immediately
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      let adminStatus = false;
      let data = null;
      
      if (userDoc.exists()) {
        data = userDoc.data();
        adminStatus = data.role === 'admin';
        
        // Continuous student activity tracking
        try {
          await updateDoc(userDocRef, {
            lastLogin: new Date().toISOString(),
            lastActive: new Date().toISOString()
          });
          data.lastLogin = new Date().toISOString();
          data.lastActive = new Date().toISOString();
        } catch (e) {
          console.error('Error tracking login activity:', e);
        }
      }
      
      // Update state synchronously so context consumers have the correct values
      setUserData(data);
      setIsAdmin(adminStatus);
      setCurrentUser(user);
      
      return { success: true, user, isAdmin: adminStatus, userData: data };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Register function
  const register = async (name, email, password) => {
    try {
      setError(null);
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      // Set the display name in Firebase Auth Profile
      await updateProfile(user, { displayName: name });
      // Send verification email automatically upon registration
      await sendEmailVerification(user);
      return { success: true, user };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Password reset
  const resetPassword = async (email) => {
    try {
      setError(null);
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Logout function
  const logout = async () => {
    try {
      setError(null);
      await signOut(auth);
      return { success: true };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Send email verification manually
  const sendVerificationEmail = async () => {
    try {
      setError(null);
      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
        return { success: true };
      }
      return { success: false, error: 'No user logged in.' };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Refresh current authentication status
  const reloadUser = async () => {
    try {
      setError(null);
      if (auth.currentUser) {
        setLoading(true);
        await auth.currentUser.reload();
        const user = auth.currentUser;
        setCurrentUser(user);
        
        // Fetch fresh Firestore details (and provision if verified but doesn't exist!)
        const userDocRef = doc(db, 'users', user.uid);
        let userDoc = await getDoc(userDocRef);
        
        if (!userDoc.exists() && user.emailVerified) {
          await setDoc(userDocRef, {
            uid: user.uid,
            name: user.displayName || 'Student',
            email: user.email,
            role: 'student',
            subscriptions: {},
            totalScore: 0,
            testsAttempted: 0,
            rewardPoints: 0,
            streakCount: 0,
            lastActive: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            attemptedChallenges: []
          });
          userDoc = await getDoc(userDocRef);
        }

        if (userDoc.exists()) {
          setUserData(userDoc.data());
        }
        setLoading(false);
        return { success: true, user };
      }
      return { success: false, error: 'No active user found.' };
    } catch (err) {
      setLoading(false);
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Listen for authentication state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setLoading(true);
      setCurrentUser(user);
      if (user) {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          let userDoc = await getDoc(userDocRef);
          
          if (!userDoc.exists() && user.emailVerified) {
            // Lazy provision Firestore user document on first verified login
            await setDoc(userDocRef, {
              uid: user.uid,
              name: user.displayName || 'Student',
              email: user.email,
              role: 'student',
              subscriptions: {},
              totalScore: 0,
              testsAttempted: 0,
              rewardPoints: 0,
              streakCount: 0,
              lastActive: new Date().toISOString(),
              createdAt: new Date().toISOString(),
              attemptedChallenges: []
            });
            userDoc = await getDoc(userDocRef);
          }

          if (userDoc.exists()) {
            const data = userDoc.data();
            setUserData(data);
            setIsAdmin(data.role === 'admin');
          } else {
            setUserData(null);
            setIsAdmin(false);
          }
        } catch (err) {
          console.error('Error fetching user data:', err);
          setUserData(null);
          setIsAdmin(false);
        }
      } else {
        setUserData(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  // Provide auth context values
  const value = {
    currentUser,
    userData,
    isAdmin,
    loading,
    error,
    login,
    register,
    resetPassword,
    logout,
    sendVerificationEmail,
    reloadUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {loading ? <PageLoader label="Authenticating session, please wait" /> : children}
    </AuthContext.Provider>
  );
};
