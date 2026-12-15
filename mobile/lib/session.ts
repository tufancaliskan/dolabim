import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "akilli_mutfak_token";

type WebStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function webStorage(): WebStorage | null {
  if (Platform.OS !== "web") return null;
  const storage = (globalThis as { localStorage?: WebStorage }).localStorage;
  return storage ?? null;
}

/** Beni hatırla açıksa token cihazda kalır. Kapalıysa yalnızca bellektedir. */
export async function readStoredToken(): Promise<string | null> {
  const web = webStorage();
  if (web) return web.getItem(KEY);
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function writeStoredToken(token: string | null): Promise<void> {
  const web = webStorage();
  if (web) {
    if (token) web.setItem(KEY, token);
    else web.removeItem(KEY);
    return;
  }
  try {
    if (token) await SecureStore.setItemAsync(KEY, token);
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    // Mağaza erişilemezse oturum bellekte devam eder.
  }
}
