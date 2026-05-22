/**
 * Run locally: node functions/scripts/seedAdmin.js
 * Requires GOOGLE_APPLICATION_CREDENTIALS or firebase login for Admin SDK.
 */
const admin = require("firebase-admin");

const ADMIN_EMAIL = "peddu2004@gmail.com";
const ADMIN_PASSWORD = "Peddu@123";

if (!admin.apps.length) {
  admin.initializeApp({ projectId: "quizmatrix-bc2c2" });
}

const db = admin.firestore();
const auth = admin.auth();

async function seed() {
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(ADMIN_EMAIL);
    console.log("Admin auth user already exists:", userRecord.uid);
    await auth.updateUser(userRecord.uid, {
      password: ADMIN_PASSWORD,
      emailVerified: true,
      displayName: "Admin",
    });
    console.log("Password reset to seed value.");
  } catch (e) {
    if (e.code === "auth/user-not-found") {
      userRecord = await auth.createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        emailVerified: true,
        displayName: "Admin",
      });
      console.log("Created admin auth user:", userRecord.uid);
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

  console.log("Admin Firestore profile ready.");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
