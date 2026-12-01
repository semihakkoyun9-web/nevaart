export interface StudioAvatarPreset {
  id: string;
  url: string;
  nameTr: string;
  nameEn: string;
  styleTr: string;
  styleEn: string;
}

export const STUDIO_AVATAR_PRESETS: StudioAvatarPreset[] = [
  {
    id: 'watercolor',
    url: '/avatars/avatar-watercolor.svg',
    nameTr: 'Sulu Boya Portre',
    nameEn: 'Watercolor Portrait',
    styleTr: 'Akvarel & Kâğıt Doku',
    styleEn: 'Aquarelle Wash',
  },
  {
    id: 'cubist',
    url: '/avatars/avatar-cubist.svg',
    nameTr: 'Kübist (Picasso Tarzı)',
    nameEn: 'Cubist (Picasso Style)',
    styleTr: 'Geometrik Kübizm',
    styleEn: 'Geometric Cubism',
  },
  {
    id: 'impressionist',
    url: '/avatars/avatar-impressionist.svg',
    nameTr: 'Yıldızlı Fırça',
    nameEn: 'Starry Impasto',
    styleTr: 'Post-Empresyonizm',
    styleEn: 'Post-Impressionism',
  },
  {
    id: 'matisse',
    url: '/avatars/avatar-matisse.svg',
    nameTr: 'Tek Çizgi & Kolaj',
    nameEn: 'One-Line & Cut-Out',
    styleTr: 'Modernist Çizim',
    styleEn: 'Modernist Line Art',
  },
  {
    id: 'renaissance',
    url: '/avatars/avatar-renaissance.svg',
    nameTr: 'Rönesans Işığı',
    nameEn: 'Renaissance Light',
    styleTr: 'Chiaroscuro Yağlıboya',
    styleEn: 'Chiaroscuro Oil',
  },
  {
    id: 'ukiyoe',
    url: '/avatars/avatar-ukiyoe.svg',
    nameTr: 'Ukiyo-e Dalga',
    nameEn: 'Ukiyo-e Wave',
    styleTr: 'Japon Tahta Baskı',
    styleEn: 'Edo Woodblock',
  },
  {
    id: 'miniature',
    url: '/avatars/avatar-miniature.svg',
    nameTr: 'Tezhip & Şemse',
    nameEn: 'Gold Illumination',
    styleTr: 'Klasik Minyatür',
    styleEn: 'Classical Miniature',
  },
  {
    id: 'bauhaus',
    url: '/avatars/avatar-bauhaus.svg',
    nameTr: 'Bauhaus Kompozisyon',
    nameEn: 'Bauhaus Study',
    styleTr: 'Soyut Geometri',
    styleEn: 'Abstract Geometry',
  },
];

const AVATAR_STORAGE_PREFIX = 'nevaart_profile_avatar_v1_';

export function loadUserAvatar(email?: string | null): string | null {
  if (!email) return null;
  try {
    return localStorage.getItem(`${AVATAR_STORAGE_PREFIX}${email.trim().toLowerCase()}`);
  } catch {
    return null;
  }
}

export function saveUserAvatar(email: string, avatarUrl: string | null): void {
  if (!email) return;
  const key = `${AVATAR_STORAGE_PREFIX}${email.trim().toLowerCase()}`;
  try {
    if (!avatarUrl) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, avatarUrl);
    }
  } catch {}
}

/**
 * Crops & resizes any uploaded photo into a crisp 256x256 square JPEG data URL
 * so profile photos stay lightweight and fast.
 */
export function processUploadedAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Dosya okunamadı'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Görsel işlenemedi'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas oluşturulamadı'));

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
