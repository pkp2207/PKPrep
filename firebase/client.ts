import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// Firebase web config identifies the project to the browser; it is not a
// secret (access is governed by Auth and Firestore rules). The defaults keep
// the existing project working; set NEXT_PUBLIC_FIREBASE_* to point elsewhere.
const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ??
    "AIzaSyCXOzUjQp43GJ71KwIEwUkZU8vcNulxzwo",
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ??
    "pkprep-36b45.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "pkprep-36b45",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ??
    "pkprep-36b45.firebasestorage.app",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "91034030312",
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ??
    "1:91034030312:web:c4013c40822716946b795d",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Only Auth is used in the browser. All Firestore access goes through server
// actions with the Admin SDK, so client rules can deny everything.
export const auth = getAuth(app);
