export interface LinkInfo {
  shortCode: string;
  shortUrl: string;
  originalUrl: string;
  clicks: number;
  createdAt: string;
  expiresAt: string | null;
}
export interface Owned extends LinkInfo {
  key: string;
}
export const api = (
  import.meta.env.VITE_API_URL || "http://localhost:4000"
).replace(/\/$/, "");
export const historyKey = "shorten.history." + api;
export function readHistory(): Owned[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(historyKey) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item) =>
        item &&
        typeof item.key === "string" &&
        typeof item.shortCode === "string" &&
        /^https?:\/\//.test(item.shortUrl) &&
        /^https?:\/\//.test(item.originalUrl),
    );
  } catch {
    return [];
  }
}
export function newKey() {
  return btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
export async function request(path: string, init?: RequestInit) {
  let response: Response;
  try {
    response = await fetch(api + path, {
      ...init,
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error(
      "Could not reach Shorten. Check your connection and try again.",
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw Object.assign(
      new Error(body.error || "The request failed. Try again."),
      { status: response.status },
    );
  }
  return response.status === 204 ? undefined : response.json();
}
