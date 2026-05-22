import { db } from '../../firebase/config';
import {
  collection,
  getDoc,
  getDocs,
  updateDoc,
  doc,
  query,
  orderBy,
  setDoc,
} from 'firebase/firestore';
import { invalidatePricingCache } from '../../services/pricingConfigService';
import { invalidateSubjectsCache } from './subjectService';

const SUBJECTS_COLLECTION = 'subjects';
const PRICING_CONFIG_REF = doc(db, 'adminConfig', 'pricing');

const syncPricingConfig = async () => {
  const q = query(collection(db, SUBJECTS_COLLECTION), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  const subjects = {};
  querySnapshot.docs.forEach((d) => {
    const data = d.data();
    subjects[d.id] = {
      name: data.name,
      monthlyPrice: data.monthlyPrice || 0,
      threeMonthPrice: data.threeMonthPrice || 0,
      isFree: data.isFree || false,
      isActive: data.isActive !== undefined ? data.isActive : true,
    };
  });
  const paidMonthly = querySnapshot.docs
    .map((d) => d.data())
    .filter((s) => s.isActive !== false && !s.isFree)
    .reduce((sum, s) => sum + Number(s.monthlyPrice || 0), 0);

  const configSnap = await getDoc(PRICING_CONFIG_REF);
  const existingFullAccess = configSnap.exists()
    ? configSnap.data().fullAccess
    : null;

  await setDoc(PRICING_CONFIG_REF, {
    subjects,
    fullAccess: existingFullAccess || {
      monthlyPrice: paidMonthly || 10,
      threeMonthPrice: Math.round((paidMonthly || 10) * 2.5),
      enabled: true,
    },
    updatedAt: new Date().toISOString(),
  }, { merge: true });
  invalidatePricingCache();
  invalidateSubjectsCache();
};

export const getFullAccessPricing = async () => {
  const snap = await getDoc(PRICING_CONFIG_REF);
  if (snap.exists() && snap.data().fullAccess) {
    return snap.data().fullAccess;
  }
  return { monthlyPrice: 10, threeMonthPrice: 25, enabled: true };
};

export const updateFullAccessPricing = async (pricingData) => {
  const snap = await getDoc(PRICING_CONFIG_REF);
  const existing = snap.exists() ? snap.data() : { subjects: {} };
  await setDoc(
    PRICING_CONFIG_REF,
    {
      ...existing,
      fullAccess: {
        monthlyPrice: Number(pricingData.monthlyPrice) || 0,
        threeMonthPrice: Number(pricingData.threeMonthPrice) || 0,
        enabled: pricingData.enabled !== false,
      },
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
  invalidatePricingCache();
  invalidateSubjectsCache();
};

export const getAllPricing = async () => {
  try {
    const q = query(collection(db, SUBJECTS_COLLECTION), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      name: doc.data().name,
      monthlyPrice: doc.data().monthlyPrice || 0,
      threeMonthPrice: doc.data().threeMonthPrice || 0,
      isFree: doc.data().isFree || false,
      isActive: doc.data().isActive !== undefined ? doc.data().isActive : true
    }));
  } catch (error) {
    console.error('Error fetching pricing:', error);
    throw new Error('Failed to fetch pricing');
  }
};

export const updatePricing = async (subjectId, pricingData) => {
  try {
    const docRef = doc(db, SUBJECTS_COLLECTION, subjectId);
    await updateDoc(docRef, pricingData);
    await syncPricingConfig();
    invalidatePricingCache();
  } catch (error) {
    console.error('Error updating pricing:', error);
    throw new Error('Failed to update pricing');
  }
};

export const rebuildPricingCache = syncPricingConfig;
