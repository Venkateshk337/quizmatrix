import { db } from '../../firebase/config';
import { 
  doc, 
  getDoc, 
  updateDoc, 
  collection, 
  addDoc,
  query,
  where,
  getDocs,
  orderBy,
  limit 
} from 'firebase/firestore';

export const getStudentData = async (uid) => {
  if (!uid) return null;
  const docRef = doc(db, 'users', uid);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() };
  }
  return null;
};

/**
 * Gets the most recent active subscription for a user.
 */
export const getUserSubscription = async (uid) => {
  if (!uid) return null;
  try {
    const q = query(
      collection(db, 'subscriptions'),
      where('uid', '==', uid),
      where('status', '==', 'active'),
      orderBy('expiryDate', 'desc'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return { id: snap.docs[0].id, ...snap.docs[0].data() };
    }
    return null;
  } catch (error) {
    console.error('Error fetching subscription:', error);
    return null;
  }
};

/**
 * Processes a mock payment checkout and securely provisions the subscription.
 */
export const processSubscriptionPayment = async (uid, planId, planName, amount, paymentMethod) => {
  if (!uid || !planId) throw new Error('Invalid parameters');
  
  try {
    // 1. Calculate validity (30 days for monthly)
    const now = new Date();
    const expiry = new Date(now);
    expiry.setDate(expiry.getDate() + 30); // 30 days validity

    // 2. Create the immutable payment ledger record
    const paymentData = {
      uid,
      planId,
      amount,
      paymentMethod,
      paymentStatus: 'Success',
      timestamp: now.toISOString(),
      transactionId: 'TXN_' + Math.random().toString(36).substr(2, 9).toUpperCase()
    };
    const paymentRef = await addDoc(collection(db, 'payments'), paymentData);

    // 3. Provision the Subscription Access
    const subscriptionData = {
      uid,
      planId,
      planName,
      amountPaid: amount,
      status: 'active',
      startDate: now.toISOString(),
      expiryDate: expiry.toISOString(),
      paymentId: paymentRef.id
    };
    const subRef = await addDoc(collection(db, 'subscriptions'), subscriptionData);

    return { success: true, subscriptionId: subRef.id, paymentId: paymentRef.id };
  } catch (error) {
    console.error('Error processing subscription payment:', error);
    throw new Error('Payment processing failed');
  }
};

export const updateStreak = async (uid) => {
  if (!uid) return;
  const docRef = doc(db, 'users', uid);
  const docSnap = await getDoc(docRef);
  
  if (docSnap.exists()) {
    const data = docSnap.data();
    const lastActiveStr = data.lastActive;
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    
    let newStreak = data.streakCount || 0;
    
    if (lastActiveStr) {
      const lastActiveDate = new Date(lastActiveStr);
      const lastActiveDayStr = lastActiveDate.toISOString().split('T')[0];
      
      if (lastActiveDayStr !== todayStr) {
        // Calculate difference in days
        lastActiveDate.setHours(0,0,0,0);
        const today = new Date(now);
        today.setHours(0,0,0,0);
        const diffTime = Math.abs(today - lastActiveDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        
        if (diffDays === 1) {
          // Consecutive day
          newStreak += 1;
        } else if (diffDays > 1) {
          // Streak broken
          newStreak = 1;
        }
      }
    } else {
      newStreak = 1; // First time active
    }
    
    await updateDoc(docRef, {
      streakCount: newStreak,
      lastActive: now.toISOString()
    });
    
    return newStreak;
  }
};
