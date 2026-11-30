/**
 * NEVAART — Firebase Authentication & Cloud Firestore Service
 * %100 Firebase tabanlı kimlik doğrulama: yerel localStorage hesap/şifre saklamaz.
 */
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  updatePassword,
  setPersistence,
  indexedDBLocalPersistence,
  browserSessionPersistence,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  Firestore,
} from 'firebase/firestore';
import { User, UserRole } from '../types';

export const FOUNDER_CURATOR_EMAIL = 'semihakkoyun9@gmail.com';

export interface FirebaseConfigParams {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
}

export function getFirebaseConfig(): FirebaseConfigParams {
  const env = (import.meta as any).env || {};
  return {
    apiKey: env.VITE_FIREBASE_API_KEY || '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'nevaart.firebaseapp.com',
    projectId: env.VITE_FIREBASE_PROJECT_ID || 'nevaart',
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'nevaart.firebasestorage.app',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '727206003779',
    appId: env.VITE_FIREBASE_APP_ID || '1:727206003779:web:db63104049f2c2061880f6',
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || 'G-SEYRV3G85D',
  };
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureFirebaseApp(): FirebaseApp | null {
  if (appInstance) return appInstance;
  const cfg = getFirebaseConfig();
  if (!cfg.apiKey) return null;
  try {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(cfg);
    return appInstance;
  } catch {
    return null;
  }
}

export function getFirebaseAuth(): Auth | null {
  if (authInstance) return authInstance;
  const app = ensureFirebaseApp();
  if (!app) return null;
  try {
    authInstance = getAuth(app);
    return authInstance;
  } catch {
    return null;
  }
}

export function getFirebaseDb(): Firestore | null {
  if (dbInstance) return dbInstance;
  const app = ensureFirebaseApp();
  if (!app) return null;
  try {
    dbInstance = getFirestore(app);
    return dbInstance;
  } catch {
    return null;
  }
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseAuth() !== null;
}

export function getCurrentFirebaseProvider(): 'google' | 'password' | 'unknown' {
  const auth = getFirebaseAuth();
  const providers = auth?.currentUser?.providerData?.map((p) => p.providerId) || [];
  if (providers.includes('google.com')) return 'google';
  if (providers.includes('password')) return 'password';
  return 'unknown';
}

export function mapFirebaseUserToNevaUser(fbUser: FirebaseUser): User {
  const cleanEmail = (fbUser.email || '').toLowerCase().trim();
  const isFounder = cleanEmail === FOUNDER_CURATOR_EMAIL;
  const role: UserRole = isFounder ? 'curator' : 'visitor';

  return {
    id: Math.abs(fbUser.uid.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)) || Date.now(),
    name: fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Müze Üyesi'),
    email: cleanEmail,
    role,
    avatar: fbUser.photoURL || undefined,
    joinedDate: fbUser.metadata?.creationTime
      ? new Date(fbUser.metadata.creationTime).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0],
  };
}

/**
 * Firestore 'users/{uid}' belgesiyle rol ve profil senkronizasyonu (hata fırlatmaz).
 */
export async function syncUserProfileToFirestore(user: User): Promise<User> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return user;

  const isFounder = user.email.toLowerCase() === FOUNDER_CURATOR_EMAIL;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      const storedRole = data?.role as UserRole | undefined;
      const effectiveRole: UserRole = isFounder
        ? 'curator'
        : storedRole === 'member' || storedRole === 'curator' || storedRole === 'visitor'
          ? storedRole
          : user.role;
      return {
        ...user,
        name: typeof data?.name === 'string' && data.name.trim() ? data.name : user.name,
        role: effectiveRole,
        joinedDate: typeof data?.joinedDate === 'string' ? data.joinedDate : user.joinedDate,
      };
    }

    await setDoc(userRef, {
      uid,
      name: user.name,
      email: user.email,
      role: isFounder ? 'curator' : user.role,
      joinedDate: user.joinedDate,
      updatedAt: new Date().toISOString(),
    });
    return { ...user, role: isFounder ? 'curator' : user.role };
  } catch {
    return user;
  }
}

export async function fetchFirestoreUsers(): Promise<User[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const email = String(data?.email || '').toLowerCase();
        if (!email) return null;
        return {
          id: Math.abs(d.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)) || Date.now(),
          name: String(data?.name || email.split('@')[0]),
          email,
          role: (data?.role as UserRole) || 'visitor',
          joinedDate: String(data?.joinedDate || new Date().toISOString().split('T')[0]),
        } as User;
      })
      .filter((u): u is User => u !== null);
  } catch {
    return [];
  }
}

export async function updateFirestoreUserRole(email: string, role: UserRole): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  const cleanEmail = email.trim().toLowerCase();
  try {
    const snap = await getDocs(collection(db, 'users'));
    const match = snap.docs.find((d) => String(d.data()?.email || '').toLowerCase() === cleanEmail);
    if (!match) return false;
    await setDoc(
      doc(db, 'users', match.id),
      { role, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function loginWithFirebaseGoogle(): Promise<{
  ok: boolean;
  message: string;
  user?: User;
}> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      return {
        ok: false,
        message: 'Firebase yapılandırması ortam değişkenlerinde (VITE_FIREBASE_API_KEY) tanımlı olmalıdır.',
      };
    }
    await setPersistence(auth, indexedDBLocalPersistence).catch(() => {});
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const nevaUser = await syncUserProfileToFirestore(mapFirebaseUserToNevaUser(result.user));
    return {
      ok: true,
      message: `Google ile güvenle giriş yapıldı: ${nevaUser.name}`,
      user: nevaUser,
    };
  } catch (err: any) {
    let msg = 'Google ile giriş yapılırken bir sorun oluştu.';
    if (err?.code === 'auth/popup-closed-by-user') {
      msg = 'Giriş penceresi kapatıldı.';
    } else if (err?.code === 'auth/unauthorized-domain') {
      msg = 'Bu alan adı Firebase Yetkili Alan Adları listesinde ekli değil. Firebase Console > Authentication > Settings altından alan adınızı ekleyin.';
    } else if (err?.message) {
      msg = err.message;
    }
    return { ok: false, message: msg };
  }
}

export async function loginWithFirebaseEmail(
  email: string,
  pass: string,
  rememberMe = true
): Promise<{ ok: boolean; message: string; user?: User }> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { ok: false, message: 'Firebase API anahtarı yapılandırılmamış.' };
    }
    await setPersistence(
      auth,
      rememberMe ? indexedDBLocalPersistence : browserSessionPersistence
    ).catch(() => {});
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    const nevaUser = await syncUserProfileToFirestore(mapFirebaseUserToNevaUser(cred.user));
    return {
      ok: true,
      message: `Hoş geldiniz, ${nevaUser.name}!`,
      user: nevaUser,
    };
  } catch (err: any) {
    let msg = 'E-posta adresi veya şifre hatalı.';
    if (err?.code === 'auth/invalid-credential' || err?.code === 'auth/wrong-password' || err?.code === 'auth/user-not-found') {
      msg = 'E-posta adresi veya şifre hatalı.';
    } else if (err?.code === 'auth/too-many-requests') {
      msg = 'Çok fazla başarısız deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
    } else if (err?.message) {
      msg = err.message;
    }
    return { ok: false, message: msg };
  }
}

export async function registerWithFirebaseEmail(
  name: string,
  email: string,
  pass: string
): Promise<{ ok: boolean; message: string; user?: User }> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { ok: false, message: 'Firebase API anahtarı yapılandırılmamış.' };
    }
    await setPersistence(auth, indexedDBLocalPersistence).catch(() => {});
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    const baseUser = mapFirebaseUserToNevaUser(cred.user);
    baseUser.name = name.trim() || baseUser.name;
    const nevaUser = await syncUserProfileToFirestore(baseUser);
    return {
      ok: true,
      message: `Kaydınız başarıyla oluşturuldu, ${nevaUser.name}!`,
      user: nevaUser,
    };
  } catch (err: any) {
    let msg = 'Kayıt işlemi başarısız oldu.';
    if (err?.code === 'auth/email-already-in-use') {
      msg = 'Bu e-posta adresi zaten kayıtlı. Lütfen giriş yapın.';
    } else if (err?.code === 'auth/weak-password') {
      msg = 'Şifre çok zayıf. En az 6 karakter olmalıdır.';
    } else if (err?.code === 'auth/invalid-email') {
      msg = 'Geçersiz e-posta adresi.';
    } else if (err?.message) {
      msg = err.message;
    }
    return { ok: false, message: msg };
  }
}

export async function changeFirebasePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!auth || !user || !user.email) {
    return { ok: false, message: 'Aktif Firebase oturumu bulunamadı.' };
  }

  const providers = user.providerData.map((p) => p.providerId);
  if (!providers.includes('password')) {
    return {
      ok: false,
      message: 'Google hesabı ile giriş yapıldığı için şifre değişikliği Google Hesabım üzerinden yapılır.',
    };
  }

  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    return { ok: true, message: 'Şifreniz Firebase Authentication üzerinde güvenle güncellendi.' };
  } catch (err: any) {
    if (err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
      return { ok: false, message: 'Mevcut şifreniz doğrulanamadı.' };
    }
    if (err?.code === 'auth/requires-recent-login') {
      return { ok: false, message: 'Güvenlik nedeniyle lütfen çıkış yapıp tekrar giriş yaptıktan sonra deneyin.' };
    }
    return { ok: false, message: err?.message || 'Şifre güncellenemedi.' };
  }
}

export async function sendFirebasePasswordReset(
  email: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { ok: false, message: 'Firebase API anahtarı yapılandırılmamış.' };
    }
    await sendPasswordResetEmail(auth, email.trim());
    return {
      ok: true,
      message: `Şifre sıfırlama e-postası ${email} adresine gönderildi. Lütfen gelen kutunuzu (ve spam klasörünü) kontrol edin.`,
    };
  } catch (err: any) {
    let msg = 'Sıfırlama bağlantısı gönderilemedi.';
    if (err?.code === 'auth/user-not-found') {
      msg = 'Bu e-posta adresiyle kayıtlı bir hesap bulunamadı.';
    } else if (err?.message) {
      msg = err.message;
    }
    return { ok: false, message: msg };
  }
}

export async function logoutFirebase(): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth);
    }
  } catch {}
}

export function subscribeToFirebaseAuthState(callback: (user: User | null) => void): () => void {
  try {
    const auth = getFirebaseAuth();
    if (!auth) return () => {};
    return onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const mapped = mapFirebaseUserToNevaUser(fbUser);
        const synced = await syncUserProfileToFirestore(mapped);
        callback(synced);
      } else {
        callback(null);
      }
    });
  } catch {
    return () => {};
  }
}
