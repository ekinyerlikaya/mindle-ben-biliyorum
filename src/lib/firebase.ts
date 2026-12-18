import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { isNativePlatform } from './platform';

const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_DATABASE_URL',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export type FirebaseEnvKey = (typeof REQUIRED_ENV_KEYS)[number];

function readEnv(key: FirebaseEnvKey): string {
  const raw = import.meta.env[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

export const missingFirebaseEnvKeys: FirebaseEnvKey[] = REQUIRED_ENV_KEYS.filter(
  (key) => readEnv(key).length === 0,
);

export const isFirebaseConfigured = missingFirebaseEnvKeys.length === 0;

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firebaseDb: Database | null = null;
let firebaseInitError: string | null = null;

if (isFirebaseConfigured) {
  const options: FirebaseOptions = {
    apiKey: readEnv('VITE_FIREBASE_API_KEY'),
    authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN'),
    databaseURL: readEnv('VITE_FIREBASE_DATABASE_URL'),
    projectId: readEnv('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: readEnv('VITE_FIREBASE_APP_ID'),
  };

  try {
    firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(options);
    firebaseAuth = createAuth(firebaseApp);
    firebaseDb = getDatabase(firebaseApp);
  } catch (error) {
    firebaseInitError =
      error instanceof Error ? error.message : 'Firebase başlatılırken beklenmeyen hata oluştu.';
  }
}

export { firebaseApp, firebaseAuth, firebaseDb, firebaseInitError };

/**
 * Web tarayıcıda getAuth() aynen durur.
 * Android WebView'da oturum IndexedDB'de tutulur ve yönlendirme penceresi
 * açılmaz; aksi halde anonim giriş her açılışta sıfırlanabiliyor.
 */
function createAuth(app: FirebaseApp): Auth {
  if (!isNativePlatform()) {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    });
  } catch {
    return getAuth(app);
  }
}

export function requireDatabase(): Database {
  if (!firebaseDb) {
    throw new Error('Firebase Realtime Database yapılandırılmadı.');
  }
  return firebaseDb;
}

export function requireAuth(): Auth {
  if (!firebaseAuth) {
    throw new Error('Firebase Authentication yapılandırılmadı.');
  }
  return firebaseAuth;
}
