import axios from "axios";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_URL = (configuredApiUrl || (import.meta.env.DEV ? "http://localhost:5000/api" : "")).replace(/\/+$/, "");
const SESSION_KEY = "pulsework-session";

export function getSession() {
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (!saved) return null;

  try {
    const session = JSON.parse(saved);
    return session?.token ? session : null;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.removeItem(SESSION_KEY);
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
}

export async function apiRequest(path, { auth = true, ...options } = {}) {
  if (!API_URL) {
    throw new Error("VITE_API_URL is not configured. Set it to your backend URL ending in /api.");
  }

  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = auth ? getSession()?.token : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new Error("Cannot reach the PulseWork API. Check that the backend is running.");
  }

  let body;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    if (response.status === 401 && auth) clearSession();
    const fieldErrors = body?.errors ? Object.values(body.errors).join(" ") : "";
    throw new Error(fieldErrors || body?.message || `API request failed (${response.status})`);
  }

  return body;
}

export async function apiAxiosRequest(path, { auth = true, ...options } = {}) {
  if (!API_URL) {
    throw new Error("VITE_API_URL is not configured. Set it to your backend URL ending in /api.");
  }

  const headers = { ...options.headers };
  const token = auth ? getSession()?.token : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await axios.request({
      baseURL: API_URL,
      url: path,
      ...options,
      headers,
    });
  } catch (requestError) {
    if (!axios.isAxiosError(requestError)) throw requestError;
    if (!requestError.response) {
      throw new Error("Cannot reach the PulseWork API. Check that the backend is running.", { cause: requestError });
    }

    if (requestError.response.status === 401 && auth) clearSession();
    const body = requestError.response.data;
    const fieldErrors = body?.errors ? Object.values(body.errors).join(" ") : "";
    throw new Error(
      fieldErrors || body?.message || `API request failed (${requestError.response.status})`,
      { cause: requestError }
    );
  }

  return response.data;
}
