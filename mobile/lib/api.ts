import Constants from "expo-constants";
import { Platform } from "react-native";

import type { AuthSession, ParseResult, ShoppingCalculation, ShoppingItem, Suggestions, User } from "@/lib/types";

function resolveApiUrl(): string {
  const configured = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
  if (Platform.OS === "web") return configured;

  let hostname = "";
  try {
    hostname = new URL(configured).hostname;
  } catch {
    return configured;
  }
  // Telefonda localhost cihazın kendisidir. Expo'nun bağlandığı bilgisayar adresini kullan.
  const isLoopback = hostname === "localhost" || hostname === "127.0.0.1";
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const lanHost = hostUri?.split(":")[0];
  if (!isLoopback || !lanHost || lanHost === "localhost" || lanHost === "127.0.0.1") {
    return configured;
  }
  const url = new URL(configured);
  url.hostname = lanHost;
  return url.toString().replace(/\/$/, "");
}

const API_URL = resolveApiUrl();

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export class ApiError extends Error {}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === "string") return body.detail;
  } catch {
    // Gövde JSON değilse genel mesaj yeter.
  }
  return "İstek başarısız";
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!isForm && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(`Sunucuya ulaşılamadı (${API_URL}). Telefon ve bilgisayar aynı Wi-Fi ağında olmalı.`);
  }
  if (!response.ok) throw new ApiError(await readError(response));
  return (await response.json()) as T;
}

type UploadFile = { uri: string; name: string; type: string };

export function uploadParse(path: "/pantry/voice" | "/pantry/receipt", file: UploadFile) {
  const body = new FormData();
  // React Native FormData dosyayı { uri, name, type } olarak kabul eder.
  body.append("file", file as unknown as Blob);
  return api<ParseResult>(path, { method: "POST", body });
}

export const endpoints = {
  login: (email: string, password: string, remember_me: boolean) =>
    api<AuthSession>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, remember_me }),
    }),
  remember: (remember_me: boolean) =>
    api<AuthSession>("/auth/remember", { method: "POST", body: JSON.stringify({ remember_me }) }),
  logout: () => api<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  me: () => api<User>("/auth/me"),
  updateMe: (body: { name?: string; default_diet?: User["default_diet"] }) =>
    api<User>("/auth/me", { method: "PATCH", body: JSON.stringify(body) }),
  pantry: () => api<{ items: import("@/lib/types").PantryItem[] }>("/pantry"),
  onboarding: () => api<{ created: unknown[]; skipped: string[] }>("/pantry/onboarding-basket", { method: "POST" }),
  freeze: (id: number) => api(`/pantry/${id}/freeze`, { method: "PATCH" }),
  confirm: (items: import("@/lib/types").ParsedFood[]) =>
    api("/pantry/bulk-confirm", { method: "POST", body: JSON.stringify({ items }) }),
  suggestions: (diet: string, generate: boolean) =>
    api<Suggestions>(`/recipes/suggestions?diet=${diet}&generate=${generate}`),
  revise: (id: number, diet: string) =>
    api<import("@/lib/types").Revision>(`/recipes/${id}/revise`, {
      method: "POST",
      body: JSON.stringify({ diet }),
    }),
  shopping: () => api<{ items: ShoppingItem[] }>("/shopping-list"),
  calculate: (recipe_id: number) =>
    api<ShoppingCalculation>("/shopping-list/calculate", {
      method: "POST",
      body: JSON.stringify({ recipe_id }),
    }),
  check: (id: number, checked: boolean) =>
    api<ShoppingItem>(`/shopping-list/${id}`, { method: "PATCH", body: JSON.stringify({ checked }) }),
};
