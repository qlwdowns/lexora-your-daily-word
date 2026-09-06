import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.lexora.app",
  appName: "Lex★",
  webDir: "dist/client",
  android: {
    backgroundColor: "#0d1b26",
  },
  server: {
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 600,
      backgroundColor: "#0d1b26",
      showSpinner: false,
    },
    LocalNotifications: {
      iconColor: "#2fa39a",
    },
  },
};

export default config;
