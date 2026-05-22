import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { CACHE_TTL } from '../constants/cacheTTL';

const PRICING_DOC_REF = doc(db, 'adminConfig', 'pricing');
const CACHE_KEY = 'pricingConfigCache';

let cachedPricing = null;
let cacheTimestamp = 0;
let cacheUpdatedAt = null;
const CACHE_TTL_MS = CACHE_TTL.PRICING_MS;

const readStoredCache = () => {
  try {
    const stored = localStorage.getItem(CACHE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return {
      config: parsed.config,
      timestamp: parsed.timestamp,
      updatedAt: parsed.updatedAt ?? null,
    };
  } catch {
    localStorage.removeItem(CACHE_KEY);
    return null;
  }
};

const writeCache = (config) => {
  const now = Date.now();
  const updatedAt = config?.updatedAt ?? null;
  cachedPricing = config;
  cacheTimestamp = now;
  cacheUpdatedAt = updatedAt;
  localStorage.setItem(CACHE_KEY, JSON.stringify({
    timestamp: now,
    updatedAt,
    config,
  }));
};

const isWithinTtl = (timestamp) => Date.now() - timestamp < CACHE_TTL_MS;

export const getPricingConfig = async (forceRefresh = false) => {
  const loadFromServer = async () => {
    const configSnap = await getDoc(PRICING_DOC_REF);
    const config = configSnap.exists()
      ? configSnap.data()
      : { subjects: {}, updatedAt: null };
    writeCache(config);
    return config;
  };

  if (forceRefresh) return loadFromServer();

  let candidate = null;
  if (cachedPricing && isWithinTtl(cacheTimestamp)) {
    candidate = { config: cachedPricing, timestamp: cacheTimestamp, updatedAt: cacheUpdatedAt };
  } else {
    const stored = readStoredCache();
    if (stored && isWithinTtl(stored.timestamp)) {
      candidate = stored;
    }
  }

  if (candidate) {
    try {
      const snap = await getDoc(PRICING_DOC_REF);
      const serverUpdatedAt = snap.exists() ? (snap.data().updatedAt ?? null) : null;
      if (!serverUpdatedAt || serverUpdatedAt === candidate.updatedAt) {
        cachedPricing = candidate.config;
        cacheTimestamp = candidate.timestamp;
        cacheUpdatedAt = candidate.updatedAt;
        return candidate.config;
      }
    } catch {
      return candidate.config;
    }
  }

  return loadFromServer();
};

export const DEFAULT_FULL_ACCESS = {
  monthlyPrice: 10,
  threeMonthPrice: 25,
  enabled: true,
};

export const getFullAccessPrice = async (planId, forceRefresh = false) => {
  const config = await getPricingConfig(forceRefresh);
  const entry = config.fullAccess || DEFAULT_FULL_ACCESS;
  return planId === 'three_month'
    ? Number(entry.threeMonthPrice || 0)
    : Number(entry.monthlyPrice || 0);
};

export const getSubjectPrice = async (subjectId, planId, subjectFallback = null, forceRefresh = false) => {
  const config = await getPricingConfig(forceRefresh);
  const entry = config.subjects?.[subjectId];
  if (entry) {
    return planId === 'three_month'
      ? Number(entry.threeMonthPrice || 0)
      : Number(entry.monthlyPrice || 0);
  }
  if (subjectFallback) {
    return planId === 'three_month'
      ? Number(subjectFallback.threeMonthPrice || 0)
      : Number(subjectFallback.monthlyPrice || 0);
  }
  return 0;
};

export const invalidatePricingCache = () => {
  cachedPricing = null;
  cacheTimestamp = 0;
  cacheUpdatedAt = null;
  localStorage.removeItem(CACHE_KEY);
};
