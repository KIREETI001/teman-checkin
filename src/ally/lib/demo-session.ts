import { ALLY_API_BASE_URL } from "@/config";
import type { SessionResponse } from "./contracts";
const key = "ally-demo-session-v1";
export function getSession(): SessionResponse | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || "null");
    if (value?.sessionToken && Date.parse(value.expiresAt) > Date.now()) return value;
  } catch {
    /* expired or unavailable storage */
  }
  clearSession();
  return null;
}
export function clearSession() {
  sessionStorage.removeItem(key);
}
export async function bootstrapSession(bootstrapToken: string): Promise<SessionResponse> {
  const base = ALLY_API_BASE_URL;
  if (!base) throw new Error("Connect the Supabase backend before using a private demo link.");
  const response = await fetch(`${base}/demo/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bootstrapToken }),
    cache: "no-store",
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error?.message || "Demo link could not be verified.");
  sessionStorage.setItem(key, JSON.stringify(value));
  return value;
}
export async function bootstrapFromLocation() {
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get("demo");
  if (!token) return getSession();
  history.replaceState(null, "", location.pathname + location.search);
  return bootstrapSession(token);
}
