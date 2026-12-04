import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT_PX = 768;

/**
 * Play Store (Capacitor / Android TWA / PWA standalone) veya mobil ekran (< 768px)
 * ortamında çalışıp çalışmadığını tespit eder. Masaüstü web görünümünü etkilemez.
 */
export function isMobileAppRuntime(): boolean {
  if (typeof window === 'undefined') return false;

  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  };

  if (w.Capacitor?.isNativePlatform?.()) {
    return true;
  }

  if (typeof document !== 'undefined' && document.referrer.startsWith('android-app://')) {
    return true;
  }

  if (window.matchMedia?.('(display-mode: standalone)')?.matches) {
    return true;
  }

  return window.innerWidth < MOBILE_BREAKPOINT_PX;
}

export function useIsMobileApp(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => isMobileAppRuntime());

  useEffect(() => {
    const update = () => setIsMobile(isMobileAppRuntime());
    update();

    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX - 1}px)`);
    const onMqChange = () => update();
    if (mq.addEventListener) {
      mq.addEventListener('change', onMqChange);
    } else {
      mq.addListener(onMqChange);
    }
    window.addEventListener('resize', update, { passive: true });

    return () => {
      if (mq.removeEventListener) {
        mq.removeEventListener('change', onMqChange);
      } else {
        mq.removeListener(onMqChange);
      }
      window.removeEventListener('resize', update);
    };
  }, []);

  return isMobile;
}
