// Small fetch wrapper: adds the token, parses JSON, throws a readable error
const TOKEN_KEY = "ticketing_token";

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (t) => {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch {}
};

export async function api(path, { method = "GET", body } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error("Can't reach the server. Is it running?"), { status: 0 });
  }

  let data = null;
  try { data = await res.json(); } catch {}

  if (res.status === 401 && token) {
    // Logged out elsewhere (password changed, "log out everywhere") or expired
    setToken(null);
    window.dispatchEvent(new Event("auth:ended"));
  }
  if (!res.ok) {
    const err = new Error(data?.msg || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// Downloads a file from the API (with the login token), e.g. a CSV export
export async function apiDownload(path) {
  const token = getToken();
  const res = await fetch(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) {
    let msg = `Download failed (${res.status})`;
    try { msg = (await res.json()).msg || msg; } catch {}
    throw new Error(msg);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] || "download";
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const formatDate = (d) =>
  new Date(d).toLocaleString(undefined, {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });

export const formatPrice = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export const formatDay = (d) =>
  new Date(d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export const formatTime = (d) =>
  new Date(d).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

// Short, readable booking code from a Mongo id
export const bookingCode = (id) => `#${String(id).slice(-6).toUpperCase()}`;

// Keep in sync with server/models/Event.js
export const CATEGORIES = ["Music", "Comedy", "Theatre", "Sports", "Workshop", "Festival", "Other"];
