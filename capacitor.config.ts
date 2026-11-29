import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.renantmagalhaes.shieldqr',
  appName: 'ShieldQR',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#090d16',
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#090d16',
    },
  },
};

export default config;
