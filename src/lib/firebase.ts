/**
 * NEVAART — Firebase Authentication & Client Service
 * Google OAuth ve E-Posta / Şifre entegrasyonu.
 * Güvenlik: API anahtarları doğrudan kaynak koda yazılmaz, Vite ortam değişkenlerinden okunur.
 */
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  Auth,
} from 'firebase/auth';
import { User, UserRole } from '../types';

export interface FirebaseConfigParams {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
}

// Vite ortam değişkenlerinden güvenli okuma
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

export function getFirebaseAuth(): Auth | null {
  if (authInstance) return authInstance;

  const cfg = getFirebaseConfig();
  if (!cfg.apiKey) {
    return null;
  }

  try {
    if (getApps().length > 0) {
      appInstance = getApp();
    } else {
      appInstance = initializeApp(cfg);
    }
    authInstance = getAuth(appInstance);
    return authInstance;
  } catch {
    return null;
  }
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseAuth() !== null;
}

// Firebase kullanıcısını NevaArt User formatına dönüştürür (semihakkoyun9@gmail.com = Baş Küratör!)
export function mapFirebaseUserToNevaUser(fbUser: FirebaseUser): User {
  const cleanEmail = (fbUser.email || '').toLowerCase().trim();
  const isFounder = cleanEmail === 'semihakkoyun9@gmail.com';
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
 * Google Popup ile Hatasız Giriş
 */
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
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const nevaUser = mapFirebaseUserToNevaUser(result.user);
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
      msg = 'Bu alan adı Firebase Yetkili Alan Adları listesinde ekli değil. Firebase Console > Authentication > Settings altından nevaart.vercel.app adresini ekleyin.';
    } else if (err?.message) {
      msg = err.message;
    }
    return { ok: false, message: msg };
  }
}

/**
 * E-Posta ve Şifre ile Giriş
 */
export async function loginWithFirebaseEmail(
  email: string,
  pass: string
): Promise<{ ok: boolean; message: string; user?: User }> {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      return { ok: false, message: 'Firebase API anahtarı yapılandırılmamış.' };
    }
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    const nevaUser = mapFirebaseUserToNevaUser(cred.user);
    return {
      ok: true,
      message: `Hoş geldiniz, ${nevaUser.name}!`,
      user: nevaUser,
    };
  } catch (err: any) {
    let msg = 'E-posta veya şifre hatalı.';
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

/**
 * E-Posta ve Şifre ile Yeni Kayıt
 */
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
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    const nevaUser = mapFirebaseUserToNevaUser(cred.user);
    nevaUser.name = name.trim() || nevaUser.name;
    return {
      ok: true,
      message: `Kaydınız başarıyla oluşturuldu, ${nevaUser.name}!`,
      user: nevaUser,
    };
  } catch (err: any) {
    let msg = 'Kayıt işlemi başarısız oldu.';
    if (err?.code === 'auth/email-already-in-use') {
      msg = 'Bu e-posta adresi Firebase sisteminde zaten kayıtlı. Lütfen giriş yapın.';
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

/**
 * Şifre Sıfırlama Bağlantısı Gönderme
 */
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
      message: `Şifre sıfırlama e-postası ${email} adresine gönderildi. Lütfen gelen kutunuzu kontrol edin.`,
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

/**
 * Firebase Oturumunu Kapatma
 */
export async function logoutFirebase(): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth);
    }
  } catch {}
}

/**
 * Aktif Firebase Oturum Değişikliklerini Dinler
 */
export function subscribeToFirebaseAuthState(callback: (user: User | null) => void): () => void {
  try {
    const auth = getFirebaseAuth();
    if (!auth) return () => {};
    return onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        callback(mapFirebaseUserToNevaUser(fbUser));
      } else {
        callback(null);
      }
    });
  } catch {
    return () => {};
  }
}
