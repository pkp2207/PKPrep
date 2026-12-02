import "server-only";

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

const REQUIRED_ENV = [
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
] as const;

/**
 * Initialised on first use rather than at import time, so `next build` and
 * pages that never touch Firebase work without credentials.
 */
function ensureApp() {
  if (getApps().length > 0) return;

  const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Firebase Admin is not configured. Missing: ${missing.join(", ")}`
    );
  }

  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // Env files store the key with literal "\n" sequences.
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}

export function adminAuth(): Auth {
  ensureApp();
  return getAuth();
}

export function adminDb(): Firestore {
  ensureApp();
  return getFirestore();
}
