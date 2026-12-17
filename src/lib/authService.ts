import {
  onIdTokenChanged,
  signInAnonymously,
  type User,
} from 'firebase/auth';
import type { AuthProviderType } from '../types/stats';
import { firebaseAuth, isFirebaseConfigured } from './firebase';

export interface AuthIdentity {
  uid: string;
  isAnonymous: boolean;
  provider: AuthProviderType;
}

function mapUserToIdentity(user: User): AuthIdentity {
  if (user.isAnonymous) {
    return {
      uid: user.uid,
      isAnonymous: true,
      provider: 'anonymous',
    };
  }

  const providerId = user.providerData[0]?.providerId;
  let provider: AuthProviderType = 'email';
  if (providerId === 'google.com') {
    provider = 'google';
  } else if (providerId === 'apple.com') {
    provider = 'apple';
  }

  return {
    uid: user.uid,
    isAnonymous: false,
    provider,
  };
}

let pendingSignIn: Promise<AuthIdentity> | null = null;

/**
 * Kayıtlı oturum yüklenene kadar bekler; oturum yoksa anonim giriş yapar.
 * İleride Google/Apple/E-posta eklendiğinde mevcut uid linkWithCredential ile korunur.
 */
export async function ensureSignedIn(): Promise<AuthIdentity> {
  if (!isFirebaseConfigured || !firebaseAuth) {
    throw new Error('Firebase yapılandırılmadığı için oturum açılamıyor.');
  }

  if (!pendingSignIn) {
    pendingSignIn = (async () => {
      await firebaseAuth.authStateReady();

      if (firebaseAuth.currentUser) {
        return mapUserToIdentity(firebaseAuth.currentUser);
      }

      const credential = await signInAnonymously(firebaseAuth);
      return mapUserToIdentity(credential.user);
    })().finally(() => {
      pendingSignIn = null;
    });
  }

  return pendingSignIn;
}

export function subscribeAuthState(
  listener: (identity: AuthIdentity | null) => void,
): () => void {
  if (!firebaseAuth) {
    listener(null);
    return () => {};
  }

  return onIdTokenChanged(firebaseAuth, (user) => {
    listener(user ? mapUserToIdentity(user) : null);
  });
}

export function getCurrentIdentity(): AuthIdentity | null {
  if (!firebaseAuth?.currentUser) {
    return null;
  }
  return mapUserToIdentity(firebaseAuth.currentUser);
}
