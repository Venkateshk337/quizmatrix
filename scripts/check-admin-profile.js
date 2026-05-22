/**
 * Signs in and reports whether Firestore has role: admin.
 * Run: node scripts/check-admin-profile.js
 */
const API_KEY = "AIzaSyCMXHyNCiN5o1JvinpF74S26d9wpwFE75E";
const EMAIL = "peddu2004@gmail.com";
const PASSWORD = "Peddu@123";
const PROJECT_ID = "quizmatrix-bc2c2";

const signIn = await fetch(
  `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true }),
  }
);
const auth = await signIn.json();
if (!auth.idToken) {
  console.error("Login failed:", auth.error?.message);
  process.exit(1);
}

console.log("Auth OK — UID:", auth.localId);

const docRes = await fetch(
  `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${auth.localId}`,
  { headers: { Authorization: `Bearer ${auth.idToken}` } }
);
const doc = await docRes.json();

if (doc.error) {
  console.log("\nFirestore user doc: MISSING or unreadable");
  console.log(doc.error.message);
  console.log("\nFix: run seedAdmin or create users/" + auth.localId + " with role=admin in Firebase Console");
  process.exit(1);
}

const role = doc.fields?.role?.stringValue;
console.log("\nFirestore role:", role || "(not set)");

if (role !== "admin") {
  console.log("\n>>> This is why admin login fails after password succeeds.");
  console.log("Set role to admin in Console or run: npm run fix:admin (after functions deploy)");
  process.exit(1);
}

console.log("\nAdmin profile is correct. Login at http://localhost:5173/admin/login should work.");
