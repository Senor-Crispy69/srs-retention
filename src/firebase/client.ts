import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'AIzaSyBKx5NrNtdrYsH_Fy8A6rig3prdCWzr7bc',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'hackeysac-11a29.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'hackeysac-11a29',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'hackeysac-11a29.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '213020474194',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '1:213020474194:web:71418fa1b20aa559d0d88b',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? 'G-MM96E4YSKK',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const databaseId = import.meta.env.VITE_FIRESTORE_DATABASE_ID;
export const db = databaseId ? getFirestore(firebaseApp, databaseId) : getFirestore(firebaseApp);
