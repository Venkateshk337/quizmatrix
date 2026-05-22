/**
 * Promotes peddu2004@gmail.com from student → admin in Firestore.
 * Run: node scripts/promote-admin.js
 * Password: Peddu@123 (update PASSWORD below if you change it again)
 */
const API_KEY = 'AIzaSyCMXHyNCiN5o1JvinpF74S26d9wpwFE75E';
const PROJECT_ID = 'quizmatrix-bc2c2';
const EMAIL = 'peddu2004@gmail.com';
const PASSWORD = 'Peddu@123';

const signInRes = await fetch(
  `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true }),
  }
);
const auth = await signInRes.json();
if (!auth.idToken) {
  console.error('Login failed:', auth.error?.message);
  process.exit(1);
}

const uid = auth.localId;
console.log('Signed in as', EMAIL, 'UID:', uid);

const docUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${uid}`;
const getRes = await fetch(docUrl, {
  headers: { Authorization: `Bearer ${auth.idToken}` },
});
const doc = await getRes.json();

if (doc.error) {
  console.error('Could not read user doc:', doc.error.message);
  process.exit(1);
}

const role = doc.fields?.role?.stringValue;
console.log('Current role:', role || '(missing)');

if (role === 'admin') {
  console.log('Already admin. Open http://localhost:5173/admin/login');
  process.exit(0);
}

const patchRes = await fetch(`${docUrl}?updateMask.fieldPaths=role`, {
  method: 'PATCH',
  headers: {
    Authorization: `Bearer ${auth.idToken}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    fields: {
      role: { stringValue: 'admin' },
    },
  }),
});

const patched = await patchRes.json();
if (patched.error) {
  console.error('Could not set admin role:', patched.error.message);
  console.log('\nManual fix: Firebase Console → Firestore → users →', uid, '→ role = admin');
  process.exit(1);
}

console.log('Success! role is now admin.');
console.log('Login at http://localhost:5173/admin/login');
console.log('Email:', EMAIL);
console.log('Password:', PASSWORD);
