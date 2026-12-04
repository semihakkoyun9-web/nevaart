/**
 * Mobil & Play Store uygulaması için giriş doğrulama, XSS temizleme ve hız sınırlama yardımcıları.
 */

const rateLimitMap = new Map<string, number>();

export function sanitizePlainText(input: string, maxLength = 1000): string {
  return String(input || '')
    .replace(/<[^>]*>?/gm, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isValidEmailAddress(email: string): boolean {
  const cleaned = String(email || '').trim();
  if (cleaned.length < 5 || cleaned.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Spam ve ardışık form gönderimlerini önlemek için basit zaman aşımı kontrolü.
 * Kalan saniyeyi döner (0 ise izin verilir).
 */
export function checkActionRateLimit(actionKey: string, cooldownMs = 15000): number {
  const now = Date.now();
  const last = rateLimitMap.get(actionKey) || 0;
  const elapsed = now - last;
  if (elapsed < cooldownMs) {
    return Math.ceil((cooldownMs - elapsed) / 1000);
  }
  rateLimitMap.set(actionKey, now);
  return 0;
}
