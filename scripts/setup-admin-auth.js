/**
 * Creates or tests the admin Firebase Auth account using the public Web API key.
 * Run: node scripts/setup-admin-auth.js
 */
const API_KEY = "AIzaSyCMXHyNCiN5o1JvinpF74S26d9wpwFE75E";
const ADMIN_EMAIL = "peddu2004@gmail.com";
const ADMIN_PASSWORD = "Peddu@123";

const post = async (path, body) => {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/${path}?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
  const data = await res.json();
  return { ok: res.ok, data };
};

async function main() {
  console.log("Setting up admin auth for:", ADMIN_EMAIL);

  const signUp = await post("accounts:signUp", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    returnSecureToken: true,
  });

  if (signUp.ok) {
    console.log("Created new auth user. UID:", signUp.data.localId);
    console.log("\nNEXT: Set Firestore role to admin (see instructions below).");
    printFirestoreSteps(signUp.data.localId);
    return;
  }

  if (signUp.data?.error?.message === "EMAIL_EXISTS") {
    console.log("Auth user already exists. Testing login...");
    const signIn = await post("accounts:signInWithPassword", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      returnSecureToken: true,
    });

    if (signIn.ok) {
      console.log("Login OK. UID:", signIn.data.localId);
      console.log("\nIf admin panel still rejects you, set role: admin in Firestore:");
      printFirestoreSteps(signIn.data.localId);
      return;
    }

    console.error("Login failed:", signIn.data?.error?.message);
    console.log("\nFix: Reset password in Firebase Console → Authentication → Users");
    console.log("  Or run (after firebase login): cd functions && npm run seed:admin");
    return;
  }

  console.error("Sign up failed:", signUp.data?.error?.message || signUp.data);
}

function printFirestoreSteps(uid) {
  console.log(`
Firestore (required for admin panel):
  1. Open https://console.firebase.google.com/project/quizmatrix-bc2c2/firestore
  2. Collection: users → document ID: ${uid}
  3. Set field: role = "admin" (string)
  4. Save

Then login at http://localhost:5173/admin/login
  Email: ${ADMIN_EMAIL}
  Password: ${ADMIN_PASSWORD}
`);
}

main().catch(console.error);
