/**
 * Admin backup export — run locally with Firebase Admin credentials:
 *   node functions/scripts/exportBackup.js
 *
 * Writes JSON snapshots to ./backups/<timestamp>/
 */
const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

const COLLECTIONS = [
  "users",
  "userAnalytics",
  "questionPools",
  "subjects",
  "adminConfig",
  "adminAnalytics",
  "payments",
  "subscriptions",
  "attempts",
  "results",
  "leaderboard_cache",
];

async function exportCollection(name, outDir) {
  const snap = await db.collection(name).get();
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const file = path.join(outDir, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(rows, null, 2));
  console.log(`Exported ${name}: ${rows.length} docs`);
}

async function main() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(process.cwd(), "backups", stamp);
  fs.mkdirSync(outDir, { recursive: true });

  for (const name of COLLECTIONS) {
    await exportCollection(name, outDir);
  }

  console.log(`Backup complete: ${outDir}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
