/**
 * NEVAART — İstemci Güvenlik Doğrulamaları (Sıfır localStorage Kimlik Saklama)
 * Tüm parola/oturum yönetimi Firebase Authentication üzerinde çalışır.
 * Bu modül yalnızca parola gücü kontrolü, RAM içi kaba kuvvet kilidi ve
 * eski tarayıcılarda kalan localStorage kimlik anahtarlarını temizleme işlemini yapar.
 */

const LEGACY_AUTH_STORAGE_KEYS = [
  'nevaart_accounts_v3',
  'nevaart_secure_session_v3',
  'nevaart_login_attempts_v3',
  'nevaart_session_email',
  'nevaart_google_oauth_client_id',
];

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

/**
 * Eski yerel oturum/hesap kayıtlarını tarayıcı localStorage alanından kalıcı olarak temizler.
 */
export function purgeLegacyLocalAuthStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_AUTH_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {}
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  labelTr: string;
  labelEn: string;
  isValid: boolean;
  requirements: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const requirements = {
    length: password.length >= 8,
    upper: /[A-ZÇĞİÖŞÜ]/.test(password),
    lower: /[a-zçğıöşü]/.test(password),
    number: /\d/.test(password),
  };

  const passed = Object.values(requirements).filter(Boolean).length;
  const rawScore = Math.min(4, passed) as 0 | 1 | 2 | 3 | 4;

  const labels: Record<number, { tr: string; en: string }> = {
    0: { tr: 'Çok Zayıf', en: 'Very Weak' },
    1: { tr: 'Zayıf', en: 'Weak' },
    2: { tr: 'Orta', en: 'Fair' },
    3: { tr: 'İyi', en: 'Good' },
    4: { tr: 'Güçlü', en: 'Strong' },
  };

  return {
    score: rawScore,
    labelTr: labels[rawScore].tr,
    labelEn: labels[rawScore].en,
    isValid: requirements.length && requirements.upper && requirements.lower && requirements.number,
    requirements,
  };
}

// --- Yalnızca RAM içi (Bellek) Brute-Force Hız Sınırlaması (localStorage yazmaz) ---
let ramAttempts = 0;
let ramLockedUntil = 0;

export function getLoginLockoutRemainingSeconds(): number {
  const diff = ramLockedUntil - Date.now();
  if (diff > 0) return Math.ceil(diff / 1000);
  if (ramLockedUntil > 0) {
    ramAttempts = 0;
    ramLockedUntil = 0;
  }
  return 0;
}

export function recordFailedLoginAttempt(): { lockedSeconds: number; remainingTries: number } {
  ramAttempts += 1;
  if (ramAttempts >= MAX_ATTEMPTS) {
    ramLockedUntil = Date.now() + LOCKOUT_MS;
    return { lockedSeconds: Math.ceil(LOCKOUT_MS / 1000), remainingTries: 0 };
  }
  return { lockedSeconds: 0, remainingTries: MAX_ATTEMPTS - ramAttempts };
}

export function clearFailedLoginAttempts(): void {
  ramAttempts = 0;
  ramLockedUntil = 0;
}
