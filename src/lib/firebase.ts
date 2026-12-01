import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  inMemoryPersistence,
  type Auth,
} from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  type Firestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

function isIosOrStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as { standalone?: boolean }).standalone);
  return isIos || isStandalone;
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  const iosStandalone = isIosOrStandalone();

  // No iOS / PWA (Ecrã Principal), browserLocalPersistence evita bloqueios de IndexedDB no WebKit
  try {
    auth = initializeAuth(app, {
      persistence: iosStandalone
        ? [browserLocalPersistence, browserSessionPersistence, inMemoryPersistence]
        : [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    });
  } catch {
    auth = getAuth(app);
  }
  auth.languageCode = 'pt';

  // No iOS / PWA, memoryLocalCache + experimentalForceLongPolling garante sync 100% em tempo real
  // sem bloqueios de IndexedDB nem quedas de WebChannel/HTTP2 do Safari/iCloud Private Relay!
  try {
    db = initializeFirestore(
      app,
      iosStandalone
        ? {
            localCache: memoryLocalCache(),
            experimentalForceLongPolling: true,
          }
        : {
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
            experimentalAutoDetectLongPolling: true,
          }
    );
  } catch {
    db = getFirestore(app);
  }
}

/**
 * Limpa a cache local do Firestore (IndexedDB) ao terminar sessão
 * para não deixar dados/extratos no browser após logout.
 */
export async function clearLocalFirestoreCache(): Promise<void> {
  if (!db) return;
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch {
    try {
      if (typeof indexedDB !== 'undefined' && 'databases' in indexedDB) {
        const dbs = await indexedDB.databases();
        for (const info of dbs) {
          if (info.name && info.name.startsWith('firestore/')) {
            indexedDB.deleteDatabase(info.name);
          }
        }
      }
    } catch {
      // Ignora em browsers que restringem indexedDB.databases()
    }
  }
}

export { app, auth, db };
