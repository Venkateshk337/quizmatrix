const memoryStore = new Map();

export const getCached = (key, ttlMs = 24 * 60 * 60 * 1000, storage = 'session') => {
  if (memoryStore.has(key)) {
    const entry = memoryStore.get(key);
    if (Date.now() - entry.ts < ttlMs) return entry.data;
    memoryStore.delete(key);
  }

  const store = storage === 'local' ? localStorage : sessionStorage;
  const raw = store.getItem(key);
  if (!raw) return null;
  try {
    const { ts, data } = JSON.parse(raw);
    if (Date.now() - ts < ttlMs) {
      memoryStore.set(key, { ts, data });
      return data;
    }
    store.removeItem(key);
  } catch {
    store.removeItem(key);
  }
  return null;
};

export const setCached = (key, data, storage = 'session') => {
  const entry = { ts: Date.now(), data };
  memoryStore.set(key, entry);
  const serialized = JSON.stringify(entry);
  if (storage === 'local') localStorage.setItem(key, serialized);
  else sessionStorage.setItem(key, serialized);
};

export const invalidateCache = (key, storage = 'session') => {
  memoryStore.delete(key);
  if (storage === 'local') localStorage.removeItem(key);
  else sessionStorage.removeItem(key);
};
