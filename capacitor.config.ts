import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.anant.undermap',
  appName: 'UNDERMAP',
  // Vite build output (`npm run build`).
  webDir: 'dist',
  android: {
    // The app WebView is served from https://localhost — add that origin to UNDERMAP_CORS_ORIGINS on the API.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      // Hidden from src/lib/native.ts as soon as React mounts; this is only the fallback.
      launchShowDuration: 3000,
      launchAutoHide: true,
      backgroundColor: '#0f1b33',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK', // light icons on the navy bar
      backgroundColor: '#0f1b33',
    },
  },
}

export default config
