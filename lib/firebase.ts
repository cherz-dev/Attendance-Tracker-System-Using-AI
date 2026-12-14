import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function firebaseReady() {
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
}

export function firebaseAuth() {
  if (!firebaseReady()) throw new Error("Firebase keys are missing on Vercel.");
  const app = getApps().length ? getApp() : initializeApp(config);
  return getAuth(app);
}
