/**
 * Play Store (Android) Capacitor Yapılandırması
 * Kullanım: npm run build && npx cap add android && npx cap sync android
 */
const config = {
  appId: 'com.nexura.nevaart',
  appName: 'NevaArt',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
