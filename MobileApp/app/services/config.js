import { Platform } from "react-native";
import Constants from "expo-constants";

// 👉 Put your PC's Wi-Fi IPv4 address here (run `ipconfig` in CMD).
// Leave it as "" to fall back to auto-detection.
const MOBILE_IP = "10.176.81.104";
const PORT = 3000;

const getHost = () => {
  // Web: same machine as the dev server
  if (Platform.OS === "web") return window.location.hostname;

  // Physical phone: use the manual IP if you've set one
  if (MOBILE_IP) return MOBILE_IP;

  // Auto-detect from Expo's dev server address
  const autoHost = Constants.expoConfig?.hostUri?.split(":")[0];
  if (autoHost) return autoHost;

  // Android emulator maps the host PC to 10.0.2.2
  if (Platform.OS === "android") return "10.0.2.2";

  return "localhost";
};

export const BASE_URL = `http://${getHost()}:${PORT}/api`;