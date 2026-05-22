/* eslint-disable react-refresh/only-export-components */
// Admin Authentication Context
// Manages admin authentication state across the application
import {
    createUserWithEmailAndPassword,
    getRedirectResult,
    GoogleAuthProvider,
    onAuthStateChanged,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signInWithRedirect,
    signOut,
    updateProfile
} from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState } from 'react';
import PageLoader from '../components/shared/PageLoader';
import { auth, db } from '../firebase/config';
import { refreshUserAccess, invalidateProfileOnLogin } from '../services/accessService';
import { invalidatePricingCache } from '../services/pricingConfigService';
import { getUserAnalytics, invalidateUserAnalyticsCache } from '../services/userAnalyticsService';
import { mergeUserDisplay, pickLightweightUser } from '../utils/userProfile';
import { setCached } from '../utils/cache';
import { pingUserActivity } from '../utils/activityTracker';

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

  // Login function supports both email and username identifiers
  const login = async (identifier, password) => {
    try {
      setError(null);
      const trimmedIdentifier = identifier.trim();
      const trimmedPassword = password.trim();
      if (!trimmedIdentifier) {
        return { success: false, error: 'Email or username is required.' };
      }
      if (!trimmedPassword) {
        return { success: false, error: 'Password is required.' };
      }

      let emailToUse = trimmedIdentifier;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(trimmedIdentifier)) {
        const usernameLower = trimmedIdentifier.toLowerCase();
        const byLowercase = query(
          collection(db, 'users'),
          where('usernameLower', '==', usernameLower)
        );
        let userSnapshot = await getDocs(byLowercase);

        if (userSnapshot.empty) {
          const byUsername = query(
            collection(db, 'users'),
            where('username', '==', trimmedIdentifier)
          );
          userSnapshot = await getDocs(byUsername);
        }

        if (userSnapshot.empty) {
          return { success: false, error: 'No account found with this username or email.' };
        }

        emailToUse = userSnapshot.docs[0].data().email;
      }

      const userCredential = await signInWithEmailAndPassword(auth, emailToUse, trimmedPassword);
      const user = userCredential.user;
      
      // Fetch user role data from Firestore immediately
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      let adminStatus = false;
      let data = null;
      
      if (userDoc.exists()) {
        invalidateProfileOnLogin(user.uid);
        invalidatePricingCache();
        invalidateUserAnalyticsCache(user.uid);
        const profile = pickLightweightUser(userDoc.data());
        const syncedProfile = profile.role === 'admin'
          ? profile
          : await refreshUserAccess(user.uid, profile);
        const analytics = profile.role === 'admin' ? {} : await getUserAnalytics(user.uid, true);
        data = mergeUserDisplay(syncedProfile, analytics);
        adminStatus = syncedProfile.role === 'admin';
        setCached(`userProfile_${user.uid}`, syncedProfile, 'session');
        pingUserActivity(user).catch(() => {});
      }
      
      setUserData(data);
      setIsAdmin(adminStatus);
      setCurrentUser(user);
      
      return { success: true, user, isAdmin: adminStatus, userData: data };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  // Google Login function for students
  const loginWithGoogle = async () => {
    try {
      setError(null);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account'
      });
      await signInWithRedirect(auth, provider);
      return { success: true, redirect: true };
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    }
  };

  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result) {
          // Redirect sign-in completed; currentUser will update via onAuthStateChanged.
          console.log('Firebase redirect result received.');
        }
      })
      .catch((err) => {
        if (err.code !== 'auth/redirect-cancelled-by-user') {
          console.error('Google redirect error:', err);
          setError(err.message);
        }
      });
  }, []);

  // Register function creates both Firebase auth and Firestore user record
  const register = async (name, username, email, password) => {
    try {
      setError(null);
      const usernameLower = username.trim().toLowerCase();
      const usernameQuery = query(
        collection(db, 'users'),
        where('usernameLower', '==', usernameLower)
      );
      const existingUsername = await getDocs(usernameQuery);
      if (!existingUsername.empty) {
        return { success: false, error: 'Username is already taken.' };
      }

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await updateProfile(user, { displayName: name });

      const profile = {
        uid: user.uid,
        name,
        username,
        usernameLower,
        email,
        role: 'student',
        provider: 'password',
        profilePhoto: user.photoURL || '',
        createdAt: new Date().toISOString(),
        activeSubjects: [],
        demoTaken: {},
      };
      await setDoc(doc(db, 'users', user.uid), profile);
      await setDoc(doc(db, 'userAnalytics', user.uid), {
        totalScore: 0,
        testsAttempted: 0,
        rewardPoints: 0,
        streakCount: 0,
        recommendationCache: { difficulty: 'medium', weakTopics: [] },
        updatedAt: new Date().toISOString(),
      });
      const newUserData = mergeUserDisplay(profile, {
        totalScore: 0,
        testsAttempted: 0,
        rewardPoints: 0,
        streakCount: 0,
      });
      await sendEmailVerification(user);

      setUserData(newUserData);
      setIsAdmin(false);
      setCurrentUser(user);

      return { success: true, user, userData: newUserData };
    } catch (err) {
      setError(err.message);

      let friendlyError = err.message;
      if (err.code === 'auth/email-already-in-use') {
        friendlyError = 'An account already exists with this email address.';
      } else if (err.code === 'auth/invalid-email') {
        friendlyError = 'Please enter a valid email address.';
      } else if (err.code === 'auth/weak-password') {
        friendlyError = 'Password is too weak. Use at least 8 characters with numbers and letters.';
      }

      return { success: false, error: friendlyError };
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
        try {
          await auth.currentUser.reload();
        } catch (reloadErr) {
          // Stale/invalid session — ignore lookup 400; onAuthStateChanged will reconcile
          console.warn('Auth reload skipped:', reloadErr?.code || reloadErr?.message);
        }
        const user = auth.currentUser;
        setCurrentUser(user);
        
        // Fetch fresh Firestore details (and provision if verified but doesn't exist!)
        const userDocRef = doc(db, 'users', user.uid);
        let userDoc = await getDoc(userDocRef);
        
        if (!userDoc.exists() && user.emailVerified) {
          const profile = {
            uid: user.uid,
            name: user.displayName || 'Student',
            email: user.email,
            role: 'student',
            activeSubjects: [],
            demoTaken: {},
            createdAt: new Date().toISOString(),
          };
          await setDoc(userDocRef, profile);
          await setDoc(doc(db, 'userAnalytics', user.uid), {
            totalScore: 0,
            testsAttempted: 0,
            rewardPoints: 0,
            streakCount: 0,
            recommendationCache: { difficulty: 'medium', weakTopics: [] },
          });
          userDoc = await getDoc(userDocRef);
        }

        if (userDoc.exists()) {
          const profile = pickLightweightUser(userDoc.data());
          const analytics = await getUserAnalytics(user.uid);
          setUserData(mergeUserDisplay(profile, analytics));
        }
        await pingUserActivity(user);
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
            const profile = {
              uid: user.uid,
              name: user.displayName || 'Student',
              email: user.email,
              role: 'student',
              activeSubjects: [],
              demoTaken: {},
              createdAt: new Date().toISOString(),
            };
            await setDoc(userDocRef, profile);
            await setDoc(doc(db, 'userAnalytics', user.uid), {
              totalScore: 0,
              testsAttempted: 0,
              rewardPoints: 0,
              streakCount: 0,
              recommendationCache: { difficulty: 'medium', weakTopics: [] },
            });
            userDoc = await getDoc(userDocRef);
          }

          if (userDoc.exists()) {
            invalidateProfileOnLogin(user.uid);
            invalidatePricingCache();
            const profile = pickLightweightUser(userDoc.data());
            const syncedProfile = profile.role === 'admin'
              ? profile
              : await refreshUserAccess(user.uid, profile);
            const analytics = profile.role === 'admin' ? {} : await getUserAnalytics(user.uid, true);
            const merged = mergeUserDisplay(syncedProfile, analytics);
            setUserData(merged);
            setCached(`userProfile_${user.uid}`, syncedProfile, 'session');
            setIsAdmin(syncedProfile.role === 'admin');
            pingUserActivity(user).catch(() => {});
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
    loginWithGoogle,
    register,
    resetPassword,
    logout,
    sendVerificationEmail,
    reloadUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {loading ? (
        <PageLoader
          label="Signing you in"
          hint="We are loading your profile, subject access, and progress. This can take a few seconds on slower connections."
          steps={[
            'Verifying your session…',
            'Loading your profile…',
            'Syncing subject access…',
            'Preparing your workspace…',
          ]}
        />
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};
