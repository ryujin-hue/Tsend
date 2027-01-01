import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.ryujin.tsend",
  appName: "Tsend",
  webDir: "../out",
  server: {
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      backgroundColor: "#09090b",
      splashFullScreen: true,
      splashImmersive: true,
      showSpinner: true,
      androidSpinnerStyle: "large",
      spinnerColor: "#3b82f6",
      launchAutoHide: false,
      androidScaleType: "CENTER_CROP",
    },
  },
};

export default config;
