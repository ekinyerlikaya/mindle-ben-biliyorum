import type { CapacitorConfig } from '@capacitor/cli';

/**
 * iOS klasörü bilinçli olarak yok. Ayarlar ileride `npx cap add ios` için de geçerli:
 * https şeması, localhost ve SystemBars.
 * Android WebView adresi https://localhost olur. Firebase Console'da localhost
 * yetkili alan adları arasında durmalıdır.
 */
const config: CapacitorConfig = {
  appId: 'com.ekinyerlikaya.mindle',
  appName: 'Mindle: Ben Biliyorum!',
  webDir: 'dist',
  backgroundColor: '#F3AE24',
  android: {
    backgroundColor: '#F3AE24',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
    hostname: 'localhost',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#F3AE24',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'LIGHT',
      backgroundColor: '#F3AE24',
    },
  },
};

export default config;
