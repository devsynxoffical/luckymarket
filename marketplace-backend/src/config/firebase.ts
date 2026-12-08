import admin from 'firebase-admin';
import { AppError } from '../middleware/error_handler';
import { env } from './env';

export interface DecodedFirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
  phoneNumber: string | null;
  signInProvider: string | null;
}

export interface FcmMulticastPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface FcmMulticastResult {
  successCount: number;
  failureCount: number;
  invalidTokens: string[];
}

export interface FirebaseMessagingProvider {
  isConfigured(): boolean;
  sendMulticast(
    tokens: string[],
    payload: FcmMulticastPayload,
  ): Promise<FcmMulticastResult>;
}

export interface FirebaseAuthProvider {
  isConfigured(): boolean;
  verifyIdToken(idToken: string): Promise<DecodedFirebaseUser>;
  revokeRefreshTokens(uid: string): Promise<void>;
  deleteUser(uid: string): Promise<void>;
}

let firebaseApp: admin.app.App | null = null;
let initAttempted = false;

function normalizePrivateKey(rawKey: string): string {
  return rawKey.replace(/\\n/g, '\n').trim();
}

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    env.FIREBASE_PROJECT_ID &&
      env.FIREBASE_CLIENT_EMAIL &&
      env.FIREBASE_PRIVATE_KEY,
  );
}

export function getFirebaseApp(): admin.app.App | null {
  if (firebaseApp) return firebaseApp;
  if (admin.apps.length > 0) {
    firebaseApp = admin.apps[0] ?? null;
    return firebaseApp;
  }
  if (initAttempted) return null;
  initAttempted = true;

  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  firebaseApp = admin.initializeApp({
    credential: admin.credential.cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: normalizePrivateKey(env.FIREBASE_PRIVATE_KEY),
    }),
    projectId: env.FIREBASE_PROJECT_ID,
  });

  return firebaseApp;
}

export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<DecodedFirebaseUser> {
  const app = getFirebaseApp();
  if (!app) {
    throw new AppError(
      503,
      'Firebase Admin SDK is not configured on the server',
    );
  }

  try {
    const decoded = await app.auth().verifyIdToken(idToken, true);
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === 'string' ? decoded.name : null,
      picture: typeof decoded.picture === 'string' ? decoded.picture : null,
      phoneNumber:
        typeof decoded.phone_number === 'string' ? decoded.phone_number : null,
      signInProvider: decoded.firebase?.sign_in_provider ?? null,
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (code === 'auth/id-token-expired') {
      throw new AppError(401, 'Firebase ID token has expired');
    }
    if (code === 'auth/id-token-revoked') {
      throw new AppError(401, 'Firebase ID token has been revoked');
    }
    throw new AppError(401, 'Invalid Firebase ID token');
  }
}

export async function revokeFirebaseRefreshTokens(uid: string): Promise<void> {
  const app = getFirebaseApp();
  if (!app) return;
  await app.auth().revokeRefreshTokens(uid);
}

export async function deleteFirebaseUser(uid: string): Promise<void> {
  const app = getFirebaseApp();
  if (!app) return;
  try {
    await app.auth().deleteUser(uid);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code !== 'auth/user-not-found') {
      throw err;
    }
  }
}

export const defaultFirebaseAuthProvider: FirebaseAuthProvider = {
  isConfigured: isFirebaseAdminConfigured,
  verifyIdToken: verifyFirebaseIdToken,
  revokeRefreshTokens: revokeFirebaseRefreshTokens,
  deleteUser: deleteFirebaseUser,
};

const INVALID_FCM_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

export async function sendFcmMulticast(
  tokens: string[],
  payload: FcmMulticastPayload,
): Promise<FcmMulticastResult> {
  if (tokens.length === 0) {
    return { successCount: 0, failureCount: 0, invalidTokens: [] };
  }

  const app = getFirebaseApp();
  if (!app) {
    return { successCount: 0, failureCount: 0, invalidTokens: [] };
  }

  const response = await app.messaging().sendEachForMulticast({
    tokens,
    notification: {
      title: payload.title,
      body: payload.body,
    },
    ...(payload.data ? { data: payload.data } : {}),
  });

  const invalidTokens: string[] = [];
  response.responses.forEach((res, idx) => {
    if (!res.success && res.error?.code) {
      if (INVALID_FCM_ERROR_CODES.has(res.error.code)) {
        invalidTokens.push(tokens[idx]);
      }
    }
  });

  return {
    successCount: response.successCount,
    failureCount: response.failureCount,
    invalidTokens,
  };
}

export const defaultFirebaseMessagingProvider: FirebaseMessagingProvider = {
  isConfigured: isFirebaseAdminConfigured,
  sendMulticast: sendFcmMulticast,
};
