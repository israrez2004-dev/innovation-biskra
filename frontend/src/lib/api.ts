export type AuthUser = { id: number; email: string; firstName?: string; lastName?: string; roles: string[]; admin: boolean; };

const TOKEN_KEY = "innovation_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(t: string | null) {
  if (typeof window === "undefined") return;
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers: Record<string, string> = { ...(options.headers as Record<string, string> || {}) };
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const ct = res.headers.get("content-type") || "";
  let data: any = null;
  if (ct.includes("application/json")) data = await res.json();
  else data = await res.text();
  if (!res.ok) {
    const msg = typeof data === "string" ? data : (data?.message || data?.error || JSON.stringify(data));
    throw new Error(`HTTP ${res.status}: ${msg}`);
  }
  return data;
}

export function logout() {
  setToken(null);
  if (typeof window !== "undefined") window.location.href = "/login";
}
export function isAdminFromMe(me: any): boolean {
  return me?.admin === true || (me?.roles || []).some((r: string) => r.toUpperCase() === "ADMIN");
}