/**
 * Cloud Functions for QuizMatrix
 * - Razorpay payments (adminConfig pricing)
 * - Secure test generation & result submission
 * - Admin seed
 */

const { setGlobalOptions } = require("firebase-functions");
const { onRequest, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const Razorpay = require("razorpay");
const crypto = require("crypto");

admin.initializeApp();
const db = getFirestore();
const auth = admin.auth();
setGlobalOptions({ maxInstances: 10 });

const ADMIN_EMAIL = "peddu2004@gmail.com";
const ADMIN_PASSWORD = "Peddu@123";

let razorpayClient = null;
const getRazorpay = () => {
  if (!razorpayClient) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new HttpsError(
        "failed-precondition",
        "Razorpay is not configured on the server."
      );
    }
    razorpayClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return razorpayClient;
};

const ALLOWED_ORIGIN_PATTERNS = [
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
  /^https:\/\/[a-z0-9-]+\.web\.app$/,
  /^https:\/\/[a-z0-9-]+\.firebaseapp\.com$/,
];

const resolveCorsOrigin = (req) => {
  const origin = req.get("Origin") || req.headers.origin;
  if (!origin) return "*";
  if (ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin))) {
    return origin;
  }
  return "*";
};

const applyCors = (req, res) => {
  const allowOrigin = resolveCorsOrigin(req);
  res.set("Access-Control-Allow-Origin", allowOrigin);
  if (allowOrigin !== "*") {
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.set("Access-Control-Max-Age", "86400");
};

const httpOptions = { region: "us-central1", cors: true };

const getStatusForCode = (code) => {
  const map = {
    unauthenticated: 401,
    "invalid-argument": 400,
    "not-found": 404,
    "failed-precondition": 412,
    "permission-denied": 403,
    internal: 500,
    unavailable: 503,
  };
  return map[code] || 500;
};

const withCors = (handler) => async (req, res) => {
  applyCors(req, res);
  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }
  try {
    return await handler(req, res);
  } catch (err) {
    console.error(err);
    applyCors(req, res);
    if (err instanceof HttpsError) {
      return res.status(getStatusForCode(err.code)).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message || "Internal server error." });
  }
};

const verifyAuthToken = async (req) => {
  const authHeader = req.headers.authorization || req.headers.Authorization || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new HttpsError("unauthenticated", "Authentication required.");
  return auth.verifyIdToken(match[1]);
};

let pricingConfigCache = null;
let pricingConfigLoadedAt = 0;

let fullAccessPricingCache = null;

const loadPricingConfig = async () => {
  const now = Date.now();
  if (pricingConfigCache && now - pricingConfigLoadedAt <= 10 * 60 * 1000) {
    return;
  }
  const configSnap = await db.collection("adminConfig").doc("pricing").get();
  const data = configSnap.exists ? configSnap.data() : {};
  pricingConfigCache = data.subjects || {};
  fullAccessPricingCache = data.fullAccess || null;
  pricingConfigLoadedAt = now;
};

const getSubjectPricing = async (subjectId, planId) => {
  await loadPricingConfig();
  if (pricingConfigCache[subjectId]) {
    const entry = pricingConfigCache[subjectId];
    return planId === "three_month"
      ? Number(entry.threeMonthPrice || 0)
      : Number(entry.monthlyPrice || 0);
  }
  const subjectDoc = await db.collection("subjects").doc(subjectId).get();
  if (!subjectDoc.exists) return 0;
  const subject = subjectDoc.data();
  return planId === "three_month"
    ? Number(subject.threeMonthPrice || 0)
    : Number(subject.monthlyPrice || 0);
};

const getFullAccessPricing = async (planId) => {
  await loadPricingConfig();
  if (fullAccessPricingCache) {
    return planId === "three_month"
      ? Number(fullAccessPricingCache.threeMonthPrice || 0)
      : Number(fullAccessPricingCache.monthlyPrice || 0);
  }
  const subjectsSnap = await db.collection("subjects").get();
  let sum = 0;
  subjectsSnap.forEach((d) => {
    const s = d.data();
    if (s.isActive !== false && !s.isFree) {
      sum += planId === "three_month"
        ? Number(s.threeMonthPrice || 0)
        : Number(s.monthlyPrice || 0);
    }
  });
  return sum;
};

const getActiveSubjectIds = async () => {
  const subjectsSnap = await db.collection("subjects").get();
  const ids = [];
  subjectsSnap.forEach((d) => {
    const s = d.data();
    if (s.isActive !== false && !s.isFree) ids.push(d.id);
  });
  return ids;
};

const loadQuestionPool = async (subjectId) => {
  const pool = { easy: [], medium: [], hard: [], version: 1, isDeleted: false };
  const metaSnap = await db.collection("questionPools").doc(`${subjectId}_meta`).get();
  if (metaSnap.exists) {
    pool.version = metaSnap.data().version || 1;
    pool.isDeleted = metaSnap.data().isDeleted === true;
  }
  const chunks = await db.collection("questionPools")
    .where("subjectId", "==", subjectId)
    .where("type", "==", "chunk")
    .get();
  if (!chunks.empty) {
    chunks.forEach((d) => {
      const data = d.data();
      if (pool[data.difficulty] && Array.isArray(data.questions)) {
        pool[data.difficulty].push(...data.questions);
      }
    });
    return pool;
  }
  const legacy = await db.collection("questionPools").doc(subjectId).get();
  if (legacy.exists && !legacy.data().isDeleted) {
    const data = legacy.data();
    pool.easy = data.easy || [];
    pool.medium = data.medium || [];
    pool.hard = data.hard || [];
    pool.version = data.version || 1;
  }
  return pool;
};

const seededRandom = (seed) => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(31, h) + seed.charCodeAt(i) | 0;
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};

const DEMO_QUESTION_SLOTS = [
  { key: "easy", count: 3, fallbacks: ["medium", "hard"] },
  { key: "medium", count: 4, fallbacks: ["easy", "hard"] },
  { key: "hard", count: 3, fallbacks: ["medium", "easy"] },
];

const dedupeQuestionsById = (items) =>
  [...new Map((items || []).map((q) => [q.id, q])).values()];

const pickDemoQuestions = (pool, seed) => {
  const buckets = {
    easy: dedupeQuestionsById(pool.easy),
    medium: dedupeQuestionsById(pool.medium),
    hard: dedupeQuestionsById(pool.hard),
  };
  const all = dedupeQuestionsById([...buckets.easy, ...buckets.medium, ...buckets.hard]);
  const totalNeeded = DEMO_QUESTION_SLOTS.reduce((sum, s) => sum + s.count, 0);
  if (all.length < totalNeeded) return null;

  const picked = new Set();
  const result = [];
  const rand = seededRandom(String(seed || `${Date.now()}`));

  const shuffleAndTake = (candidates, n) => {
    if (n <= 0) return 0;
    const available = candidates.filter((q) => !picked.has(q.id));
    const temp = [...available];
    for (let i = temp.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [temp[i], temp[j]] = [temp[j], temp[i]];
    }
    let taken = 0;
    for (const q of temp) {
      if (taken >= n) break;
      picked.add(q.id);
      result.push(q);
      taken += 1;
    }
    return taken;
  };

  for (const { key, count, fallbacks } of DEMO_QUESTION_SLOTS) {
    let remaining = count;
    remaining -= shuffleAndTake(buckets[key], remaining);
    for (const fb of fallbacks) {
      if (remaining <= 0) break;
      remaining -= shuffleAndTake(buckets[fb], remaining);
    }
    if (remaining > 0) {
      remaining -= shuffleAndTake(all, remaining);
    }
    if (remaining > 0) return null;
  }

  const final = [...result];
  for (let i = final.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [final[i], final[j]] = [final[j], final[i]];
  }
  return final;
};

const pickRandomQuestions = (pool, difficulty, count, seed) => {
  let source = [];
  if (difficulty === "mix" || difficulty === "mixed") {
    source = [...pool.easy, ...pool.medium, ...pool.hard];
  } else {
    source = pool[difficulty] || [];
    if (source.length < count) {
      source = [...pool.easy, ...pool.medium, ...pool.hard];
    }
  }
  const unique = dedupeQuestionsById(source);
  if (unique.length < count) return null;
  const rand = seededRandom(String(seed || `${Date.now()}`));
  const temp = [...unique];
  for (let i = temp.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [temp[i], temp[j]] = [temp[j], temp[i]];
  }
  return temp.slice(0, count);
};

const incrementUserAnalytics = async (uid, updates) => {
  const ref = db.collection("userAnalytics").doc(uid);
  const payload = { updatedAt: new Date().toISOString() };
  const incrementFields = new Set(["totalScore", "testsAttempted", "rewardPoints"]);
  Object.entries(updates).forEach(([key, value]) => {
    if (incrementFields.has(key) && typeof value === "number") {
      payload[key] = FieldValue.increment(value);
    } else {
      payload[key] = value;
    }
  });
  await ref.set(payload, { merge: true });
};

const isUserAdmin = async (uid) => {
  const userSnap = await db.collection("users").doc(uid).get();
  return userSnap.exists && userSnap.data().role === "admin";
};

const incrementAdminAnalytics = async (updates) => {
  const ref = db.collection("adminAnalytics").doc("summary");
  const payload = { updatedAt: new Date().toISOString() };
  Object.entries(updates).forEach(([key, value]) => {
    payload[key] = FieldValue.increment(value);
  });
  await ref.set(payload, { merge: true });
};

const isAccessEntryActive = (entry) => {
  if (!entry) return false;
  if (entry.active === false || entry.status === "expired") return false;
  const expiry = entry.expiresAt || entry.expiryDate;
  if (!expiry) return false;
  return new Date(expiry) >= new Date();
};

const userHasSubjectAccess = async (uid, subjectId) => {
  if (await isUserAdmin(uid)) return true;

  const accessSnap = await db.collection("userAccess").doc(`${uid}_${subjectId}`).get();
  if (accessSnap.exists && isAccessEntryActive(accessSnap.data())) {
    return true;
  }

  const userSnap = await db.collection("users").doc(uid).get();
  if (!userSnap.exists) return false;
  const activeSubjects = userSnap.data().activeSubjects || [];
  const now = new Date();
  return activeSubjects.some((sub) => {
    if (sub.status !== "active") return false;
    if (!sub.expiryDate || new Date(sub.expiryDate) < now) return false;
    return sub.subjectId === subjectId || sub.subjectId === "all";
  });
};

const pruneExpiredActiveSubjects = (activeSubjects = []) => {
  const now = new Date();
  return activeSubjects.filter((sub) => {
    if (sub.status !== "active") return false;
    if (!sub.expiryDate) return false;
    return new Date(sub.expiryDate) >= now;
  });
};

// ── Seed admin account (run once after deploy) ───────────────────────────────
exports.seedAdmin = onRequest(httpOptions, withCors(async (req, res) => {
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(ADMIN_EMAIL);
  } catch (e) {
    if (e.code === "auth/user-not-found") {
      userRecord = await auth.createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        emailVerified: true,
        displayName: "Admin",
      });
    } else {
      throw e;
    }
  }

  await db.collection("users").doc(userRecord.uid).set({
    uid: userRecord.uid,
    email: ADMIN_EMAIL,
    name: "Admin",
    role: "admin",
    createdAt: new Date().toISOString(),
    demoTaken: {},
    activeSubjects: [],
    totalScore: 0,
    testsAttempted: 0,
    rewardPoints: 0,
    streakCount: 0,
  }, { merge: true });

  return res.status(200).send({
    success: true,
    uid: userRecord.uid,
    email: ADMIN_EMAIL,
    message: "Admin account is ready.",
  });
}));

// ── Create Razorpay order (uses adminConfig/pricing) ─────────────────────────
exports.createRazorpayOrder = onRequest(httpOptions, withCors(async (req, res) => {
  const decodedToken = await verifyAuthToken(req);
  const { subjectId, planId } = req.body || {};

  if (!subjectId || !planId) {
    throw new HttpsError("invalid-argument", "subjectId and planId are required.");
  }
  if (!["monthly", "three_month"].includes(planId)) {
    throw new HttpsError("invalid-argument", "planId must be 'monthly' or 'three_month'.");
  }

  let price = 0;
  let subjectName = "";

  if (subjectId === "all") {
    price = await getFullAccessPricing(planId);
    subjectName = "Full Access — All Subjects";
    if (price <= 0) {
      throw new HttpsError("failed-precondition", "Full access price is not configured.");
    }
  } else {
    const subjectDoc = await db.collection("subjects").doc(subjectId).get();
    if (!subjectDoc.exists) throw new HttpsError("not-found", "Subject not found.");
    const subject = subjectDoc.data();
    if (!subject.isActive) {
      throw new HttpsError("failed-precondition", "This subject is not currently active.");
    }
    price = await getSubjectPricing(subjectId, planId);
    subjectName = subject.name || "";
    if (price <= 0) {
      throw new HttpsError("failed-precondition", "Invalid price configured for this subject/plan.");
    }
  }

  const amountInPaise = Math.round(price * 100);
  const order = await getRazorpay().orders.create({
    amount: amountInPaise,
    currency: "INR",
    receipt: `rcpt_${subjectId}_${Date.now()}`,
    notes: { subjectId, subjectName, planId, uid: decodedToken.uid },
  });

  return res.status(200).send({
    orderId: order.id,
    amount: amountInPaise,
    currency: "INR",
    keyId: process.env.RAZORPAY_KEY_ID,
    subjectName,
  });
}));

// ── Verify payment & grant subscription on user doc ──────────────────────────
exports.verifyRazorpayPayment = onRequest(httpOptions, withCors(async (req, res) => {
  const decodedToken = await verifyAuthToken(req);
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    subjectId,
    planId,
  } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new HttpsError("invalid-argument", "Missing payment verification fields.");
  }
  if (!subjectId || !planId) {
    throw new HttpsError("invalid-argument", "subjectId and planId are required.");
  }

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expectedSignature !== razorpay_signature) {
    throw new HttpsError("permission-denied", "Payment verification failed. Invalid signature.");
  }

  let subject = { name: "" };
  let price = 0;
  const isFullAccess = subjectId === "all";

  if (isFullAccess) {
    price = await getFullAccessPricing(planId);
    subject = { name: "Full Access — All Subjects" };
    if (price <= 0) {
      throw new HttpsError("failed-precondition", "Full access price is not configured.");
    }
  } else {
    const subjectDoc = await db.collection("subjects").doc(subjectId).get();
    if (!subjectDoc.exists) throw new HttpsError("not-found", "Subject not found.");
    subject = subjectDoc.data();
    price = await getSubjectPricing(subjectId, planId);
  }

  const now = new Date();
  const expiry = new Date(now);
  if (planId === "three_month") expiry.setDate(expiry.getDate() + 90);
  else expiry.setDate(expiry.getDate() + 30);

  const uid = decodedToken.uid;
  const gatewayTransactionId = razorpay_payment_id;
  const paymentDocId = gatewayTransactionId;
  const paymentRef = db.collection("payments").doc(paymentDocId);
  const accessRef = isFullAccess
    ? null
    : db.collection("userAccess").doc(`${uid}_${subjectId}`);
  const subDocId = `${uid}_${razorpay_order_id}`;
  const subRef = db.collection("subscriptions").doc(subDocId);
  const userRef = db.collection("users").doc(uid);
  const subjectIdsToGrant = isFullAccess
    ? await getActiveSubjectIds()
    : [subjectId];

  const duplicateByGateway = await db.collection("payments")
    .where("gatewayTransactionId", "==", gatewayTransactionId)
    .limit(1)
    .get();
  if (!duplicateByGateway.empty) {
    return res.status(200).send({
      success: true,
      subscriptionId: subDocId,
      expiryDate: expiry.toISOString(),
      duplicate: true,
    });
  }

  const grantResult = await db.runTransaction(async (tx) => {
    const existingPayment = await tx.get(paymentRef);
    if (existingPayment.exists) {
      return {
        duplicate: true,
        expiryDate: existingPayment.data().expiryDate || expiry.toISOString(),
      };
    }

    tx.set(paymentRef, {
      uid,
      subjectId,
      subjectName: subject.name || "",
      planType: planId,
      paymentId: gatewayTransactionId,
      gatewayTransactionId,
      orderId: razorpay_order_id,
      amount: price,
      status: "verified",
      verified: true,
      paymentStatus: "Success",
      purchaseDate: now.toISOString(),
      expiryDate: expiry.toISOString(),
      createdAt: now.toISOString(),
      grantedSubjectIds: isFullAccess ? subjectIdsToGrant : [subjectId],
    });

    tx.set(subRef, {
      uid,
      planId,
      planName: planId === "three_month" ? "3-Month Access" : "Monthly Access",
      subjectId,
      subjectName: subject.name || "",
      amountPaid: price,
      status: "active",
      startDate: now.toISOString(),
      expiryDate: expiry.toISOString(),
      razorpayPaymentId: gatewayTransactionId,
      razorpayOrderId: razorpay_order_id,
    });

    if (!isFullAccess && accessRef) {
      tx.set(accessRef, {
        uid,
        subjectId,
        active: true,
        expiresAt: expiry.toISOString(),
        paymentId: gatewayTransactionId,
        updatedAt: now.toISOString(),
      });
    }

    if (isFullAccess) {
      subjectIdsToGrant.forEach((sid) => {
        tx.set(db.collection("userAccess").doc(`${uid}_${sid}`), {
          uid,
          subjectId: sid,
          active: true,
          expiresAt: expiry.toISOString(),
          paymentId: gatewayTransactionId,
          updatedAt: now.toISOString(),
        });
      });
    }

    const userSnap = await tx.get(userRef);
    const activeSubjects = userSnap.exists
      ? [...(userSnap.data().activeSubjects || [])]
      : [];

    const upsertEntry = (sid) => {
      const compactEntry = {
        subjectId: sid,
        status: "active",
        expiryDate: expiry.toISOString(),
      };
      const existingIdx = activeSubjects.findIndex((s) => s.subjectId === sid);
      if (existingIdx >= 0) activeSubjects[existingIdx] = compactEntry;
      else activeSubjects.push(compactEntry);
    };

    if (isFullAccess) {
      upsertEntry("all");
      subjectIdsToGrant.forEach((sid) => upsertEntry(sid));
    } else {
      upsertEntry(subjectId);
    }

    tx.set(userRef, { activeSubjects }, { merge: true });

    return { duplicate: false, expiryDate: expiry.toISOString() };
  });

  if (!grantResult.duplicate) {
    await incrementAdminAnalytics({
      activeSubscriptions: 1,
      totalRevenue: price,
    });
  }

  return res.status(200).send({
    success: true,
    subscriptionId: subDocId,
    expiryDate: grantResult.expiryDate,
    duplicate: grantResult.duplicate === true,
  });
}));

// ── Generate demo/custom test (server-side) ───────────────────────────────────
exports.generateTest = onRequest(httpOptions, withCors(async (req, res) => {
  const decoded = await verifyAuthToken(req);
  const uid = decoded.uid;
  const email = decoded.email || "";
  const {
    type,
    subjectId,
    difficulty = "medium",
    numQuestions = 10,
    subjectName,
  } = req.body || {};

  if (!type || !subjectId) {
    throw new HttpsError("invalid-argument", "type and subjectId are required.");
  }
  if (!["demo", "custom", "trial"].includes(type)) {
    throw new HttpsError("invalid-argument", "type must be 'demo', 'custom', or 'trial'.");
  }

  const subjectDoc = await db.collection("subjects").doc(subjectId).get();
  if (!subjectDoc.exists) throw new HttpsError("not-found", "Subject not found.");
  const subject = subjectDoc.data();
  const isFree = subject.isFree === true;
  const hasAccess = isFree || (await userHasSubjectAccess(uid, subjectId));

  const userRef = db.collection("users").doc(uid);
  const userSnap = await userRef.get();
  const userData = userSnap.exists ? userSnap.data() : {};
  const demoTaken = { ...(userData.demoTaken || {}) };
  Object.keys(userData.demoUsed || {}).forEach((id) => {
    if (!demoTaken[id]) demoTaken[id] = true;
  });

  if (type === "demo") {
    if (hasAccess) {
      throw new HttpsError("failed-precondition", "You already have access to this subject.");
    }
    if (demoTaken[subjectId]) {
      throw new HttpsError("failed-precondition", "Demo already used for this subject.");
    }
  } else if (type === "custom" && !hasAccess) {
    throw new HttpsError("permission-denied", "Subject access required to generate custom tests.");
  } else if (type === "trial" && hasAccess) {
    throw new HttpsError("failed-precondition", "Use custom tests when you already have subject access.");
  } else if (type === "trial") {
    const existingTrials = await db.collection("tests")
      .where("generatedByUid", "==", uid)
      .where("subject", "==", subjectId)
      .where("isPersonalTrial", "==", true)
      .limit(1)
      .get();
    if (!existingTrials.empty) {
      throw new HttpsError("failed-precondition", "A trial test is already in progress for this subject.");
    }
  }

  const questionCount = type === "demo" ? 10 : Math.min(Math.max(Number(numQuestions) || 10, 5), 50);
  const pool = await loadQuestionPool(subjectId);
  if (pool.isDeleted) {
    throw new HttpsError("failed-precondition", "Question pool is not available for this subject.");
  }
  const diffKey = type === "demo" ? "mixed" : difficulty;
  const questionOrderSeed = `${uid}_${subjectId}_${type}_${Date.now()}`;
  const selectedQs = type === "demo"
    ? pickDemoQuestions(pool, questionOrderSeed)
    : pickRandomQuestions(pool, diffKey, questionCount, questionOrderSeed);
  if (!selectedQs) {
    throw new HttpsError("failed-precondition", "Not enough questions in the question pool.");
  }

  const selectedQuestionIds = selectedQs.map((q) => q.id);
  const totalMarksSum = selectedQs.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);

  const startedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + questionCount * 60 * 1000).toISOString();

  const testPayload = {
    testName: type === "demo"
      ? `Demo Test - ${subjectName || subject.name || "Subject"}`
      : type === "trial"
        ? `My Free Trial (${difficulty.toUpperCase()} - ${questionCount}Q)`
        : `Custom Practice (${difficulty.toUpperCase()} - ${questionCount}Q)`,
    subject: subjectId,
    duration: questionCount,
    difficulty: diffKey === "mixed" ? "mixed" : diffKey,
    questionIds: selectedQuestionIds,
    questionOrderSeed,
    questionVersion: pool.version || 1,
    startedAt,
    expiresAt,
    totalMarks: totalMarksSum,
    totalQuestions: questionCount,
    isSample: true,
    isDemo: type === "demo",
    isCustomTest: type === "custom",
    isPersonalTrial: type === "trial",
    generatedByUid: uid,
    createdAt: FieldValue.serverTimestamp(),
  };

  const testRef = await db.collection("tests").add(testPayload);
  const attemptId = `${uid}_${testRef.id}`;
  await db.collection("attempts").doc(attemptId).set({
    uid,
    testId: testRef.id,
    subjectId,
    status: "in_progress",
    startedAt,
    expiresAt,
    submittedAt: null,
    questionVersion: pool.version || 1,
    verified: false,
  });

  if (type === "demo") {
    await userRef.set({
      demoTaken: { ...demoTaken, [subjectId]: true },
    }, { merge: true });
  }

  return res.status(200).send({
    success: true,
    testId: testRef.id,
    test: { id: testRef.id, ...testPayload },
  });
}));

// ── Submit test result (server-validated) ─────────────────────────────────────
exports.submitTestResult = onRequest(httpOptions, withCors(async (req, res) => {
  const decoded = await verifyAuthToken(req);
  const uid = decoded.uid;
  const { testId, subjectId, scoreData } = req.body || {};

  if (!testId || !scoreData) {
    throw new HttpsError("invalid-argument", "testId and scoreData are required.");
  }

  const {
    score = 0,
    correctAnswers = 0,
    wrongAnswers = 0,
    skippedAnswers = 0,
    accuracy = 0,
    timeTaken = 0,
    totalQuestions = 0,
    totalMarks = 0,
    difficulty = "medium",
    isDemo = false,
    isSample = false,
    topicAccuracy = {},
  } = scoreData;

  const testSnap = await db.collection("tests").doc(testId).get();
  if (!testSnap.exists) throw new HttpsError("not-found", "Test not found.");
  const testData = testSnap.data();
  if (testData.generatedByUid && testData.generatedByUid !== uid) {
    throw new HttpsError("permission-denied", "You cannot submit results for this test.");
  }

  const maxScore = Number(testData.totalMarks) || totalMarks || totalQuestions;
  if (score < 0 || score > maxScore) {
    throw new HttpsError("invalid-argument", "Invalid score for this test.");
  }

  const attemptId = `${uid}_${testId}`;
  const attemptRef = db.collection("attempts").doc(attemptId);
  const existingAttempt = await attemptRef.get();
  if (existingAttempt.exists && existingAttempt.data().status === "submitted") {
    throw new HttpsError("failed-precondition", "Result already submitted for this test attempt.");
  }

  const percentage = maxScore > 0 ? (score / maxScore) * 100 : 0;
  const resolvedSubjectId = subjectId || testData.subject;
  const questionVersion = testData.questionVersion || 1;
  const nowIso = new Date().toISOString();

  const userRef = db.collection("users").doc(uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) throw new HttpsError("not-found", "User not found.");
  const studentName = userSnap.data().name || "Student";

  let pointsToAdd = 5;
  if (percentage === 100) pointsToAdd += 15;
  else if (percentage >= 80) pointsToAdd += 5;

  let nextDifficulty = "medium";
  if (percentage > 80) nextDifficulty = "hard";
  else if (percentage < 50) nextDifficulty = "easy";

  const analyticsSnap = await db.collection("userAnalytics").doc(uid).get();
  const prevAnalytics = analyticsSnap.exists ? analyticsSnap.data() : {};
  const oldTopicAccuracy = prevAnalytics.topicAccuracy || {};
  const newTopicAccuracy = { ...oldTopicAccuracy };
  Object.keys(topicAccuracy || {}).forEach((topic) => {
    if (newTopicAccuracy[topic] !== undefined) {
      newTopicAccuracy[topic] = (newTopicAccuracy[topic] + topicAccuracy[topic]) / 2;
    } else {
      newTopicAccuracy[topic] = topicAccuracy[topic];
    }
  });
  const weakTopics = Object.keys(newTopicAccuracy).filter((t) => newTopicAccuracy[t] < 60).slice(0, 3);
  const prevTotal = prevAnalytics.totalScore || 0;
  const nextRankTarget = prevTotal + score + 50;
  const recentAttempts = { ...(prevAnalytics.recentAttempts || {}), [testId]: attemptId };

  const startedAt = testData.startedAt || testData.createdAt?.toDate?.()?.toISOString?.() || nowIso;
  const expiresAt = testData.expiresAt || nowIso;

  const attemptPayload = {
    uid,
    testId,
    subjectId: resolvedSubjectId,
    score,
    accuracy,
    status: "submitted",
    startedAt,
    expiresAt,
    submittedAt: nowIso,
    questionVersion,
    verified: true,
  };

  await attemptRef.set(attemptPayload);
  await db.collection("results").doc(attemptId).set({
    userId: uid,
    testId,
    attemptId,
    subjectId: resolvedSubjectId,
    score,
    correctAnswers,
    wrongAnswers,
    skippedAnswers,
    accuracy,
    timeTaken,
    totalQuestions,
    totalMarks: maxScore,
    difficulty,
    isDemo,
    isSample,
    questionVersion,
    verified: true,
    submittedAt: nowIso,
  });

  await incrementUserAnalytics(uid, {
    totalScore: score,
    testsAttempted: 1,
    rewardPoints: pointsToAdd,
    lastScore: percentage,
    lastSubject: resolvedSubjectId,
    topicAccuracy: newTopicAccuracy,
    recommendationCache: {
      difficulty: nextDifficulty,
      weakTopics,
      lastUpdated: nowIso,
    },
    currentTest: null,
    nextRankTarget,
    recentAttempts,
  });

  const lastSync = userSnap.data().lastActivitySync
    ? new Date(userSnap.data().lastActivitySync).getTime() : 0;
  const ms24h = 24 * 60 * 60 * 1000;
  if (!lastSync || Date.now() - lastSync >= ms24h) {
    await userRef.set({ lastActivitySync: nowIso }, { merge: true });
  }

  const totalT = (prevAnalytics.testsAttempted || 0) + 1;
  const avgScore = (((prevAnalytics.averageScore || 0) * (prevAnalytics.testsAttempted || 0)) + percentage) / totalT;
  await db.collection("analytics_cache").doc(uid).set({
    averageScore: avgScore,
    totalTests: totalT,
    weakTopics,
    updatedAt: nowIso,
    latestResultId: attemptId,
    totalScore: prevTotal + score,
  }, { merge: true });

  await incrementAdminAnalytics({
    resultsCount: 1,
    testsAttempted: 1,
    totalScoreSum: score,
  });

  if (!isDemo && !isSample) {
    const leaderRef = db.collection("leaderboard_cache").doc(resolvedSubjectId);
    const leaderSnap = await leaderRef.get();
    const newEntry = {
      uid,
      studentName,
      score,
      accuracy,
      timeTaken,
      timestamp: new Date().toISOString(),
    };

    let top10 = leaderSnap.exists ? (leaderSnap.data().top10 || []) : [];
    const existingIdx = top10.findIndex((e) => e.uid === uid);
    if (existingIdx !== -1) {
      const existing = top10[existingIdx];
      let isBetter = score > existing.score
        || (score === existing.score && accuracy > existing.accuracy)
        || (score === existing.score && accuracy === existing.accuracy && timeTaken < existing.timeTaken);
      if (isBetter) top10[existingIdx] = newEntry;
    } else {
      top10.push(newEntry);
    }
    top10.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.timeTaken - b.timeTaken;
    });
    top10 = top10.slice(0, 10);
    await leaderRef.set({ top10, updatedAt: new Date().toISOString() }, { merge: true });
  }

  return res.status(200).send({
    success: true,
    resultId: attemptId,
    percentage,
  });
}));

// ── Throttled activity ping (max once per day) ────────────────────────────────
exports.updateUserActivity = onRequest(httpOptions, withCors(async (req, res) => {
  const decoded = await verifyAuthToken(req);
  const uid = decoded.uid;
  const userRef = db.collection("users").doc(uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) throw new HttpsError("not-found", "User not found.");

  const data = userSnap.data();
  const lastSync = data.lastActivitySync ? new Date(data.lastActivitySync).getTime() : 0;
  const ms24h = 24 * 60 * 60 * 1000;
  const prunedSubjects = pruneExpiredActiveSubjects(data.activeSubjects || []);
  const subjectsChanged = prunedSubjects.length !== (data.activeSubjects || []).length;
  const shouldSyncActivity = !lastSync || Date.now() - lastSync >= ms24h;

  if (!shouldSyncActivity && !subjectsChanged) {
    return res.status(200).send({ success: true, skipped: true });
  }

  const nowIso = new Date().toISOString();
  const payload = {};
  if (shouldSyncActivity) payload.lastActivitySync = nowIso;
  if (subjectsChanged) payload.activeSubjects = prunedSubjects;
  await userRef.set(payload, { merge: true });

  return res.status(200).send({
    success: true,
    skipped: !shouldSyncActivity,
    prunedSubjects: subjectsChanged,
  });
}));

// ── Rebuild admin analytics summary (admin-only, no full client scans) ───────
exports.rebuildAdminAnalytics = onRequest(httpOptions, withCors(async (req, res) => {
  const decoded = await verifyAuthToken(req);
  if (!(await isUserAdmin(decoded.uid))) {
    throw new HttpsError("permission-denied", "Admin access required.");
  }

  const [usersSnap, poolsSnap, testsSnap, paymentsSnap, subsSnap] = await Promise.all([
    db.collection("users").get(),
    db.collection("questionPools").get(),
    db.collection("tests").get(),
    db.collection("payments").get(),
    db.collection("subscriptions").get(),
  ]);

  let totalQuestions = 0;
  poolsSnap.forEach((docSnap) => {
    const d = docSnap.data();
    totalQuestions += (d.easy || []).length + (d.medium || []).length + (d.hard || []).length;
  });

  let totalRevenue = 0;
  paymentsSnap.forEach((p) => {
    if (p.data().paymentStatus === "Success") {
      totalRevenue += Number(p.data().amount) || 0;
    }
  });

  const users = usersSnap.docs.map((d) => d.data());
  const summary = {
    totalUsers: usersSnap.size,
    totalStudents: users.filter((u) => u.role === "student").length,
    totalTests: testsSnap.size,
    totalQuestions,
    resultsCount: 0,
    testsAttempted: 0,
    totalRevenue,
    activeSubscriptions: subsSnap.docs.filter((d) => d.data().status === "active").length,
    updatedAt: new Date().toISOString(),
  };

  const resultsSnap = await db.collection("results").get();
  summary.resultsCount = resultsSnap.size;
  summary.testsAttempted = resultsSnap.size;
  let totalAcc = 0;
  let totalScore = 0;
  resultsSnap.forEach((r) => {
    totalAcc += r.data().accuracy || 0;
    totalScore += r.data().score || 0;
  });
  summary.averageAccuracy = summary.resultsCount
    ? Math.round(totalAcc / summary.resultsCount) : 0;
  summary.averageScore = summary.resultsCount
    ? Math.round(totalScore / summary.resultsCount) : 0;

  await db.collection("adminAnalytics").doc("summary").set(summary, { merge: true });

  return res.status(200).send({ success: true, data: summary });
}));
