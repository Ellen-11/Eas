import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.ese.companion",
  appName: "ESE",
  loggingBehavior: "none",
  android: { webContentsDebuggingEnabled: false },
  webDir: "dist-native",
  backgroundColor: "#f5fbff",
};

export default config;
