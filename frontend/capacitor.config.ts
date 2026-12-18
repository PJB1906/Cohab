import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'in.cohab.student',
  appName: 'Cohab',
  webDir: 'dist',
  server: { hostname: 'cohab-wbf5.onrender.com', androidScheme: 'https' },
  android: { backgroundColor: '#f5f6f8', allowMixedContent: false, loggingBehavior: 'debug' },
  plugins: {
    SystemBars: { style: 'LIGHT', insetsHandling: 'native' },
    SplashScreen: { launchShowDuration: 450, launchFadeOutDuration: 180, showSpinner: false },
    Keyboard: { resizeOnFullScreen: true },
  },
}
export default config
