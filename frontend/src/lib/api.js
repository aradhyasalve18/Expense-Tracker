import { auth } from "./firebase";

const configured = (import.meta.env.VITE_API_URL || "").trim().replace(/\/$/, "");
const fallback = import.meta.env.DEV ? "http://localhost:5000" : "https://expense-tracker-6nhi.onrender.com";

// A malformed VITE_API_URL (for example a pasted Firebase app id) would send
// every request to the wrong place, so it is reported instead of being used.
const URL_PROBLEM =
  configured && !/^https?:\/\/[^\s/]+/i.test(configured)
    ? "VITE_API_URL is not a valid address. In frontend/.env set it to http://localhost:5000 (or leave it empty), then restart the dev server."
    : "";
const API_URL = configured && !URL_PROBLEM ? configured : fallback;

// The free Render tier can take up to a minute to wake after inactivity.
const TIMEOUT_MS = 70000;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function send(path, { method = "GET", body } = {}, forceRefresh = false) {
  const user = auth?.currentUser;
  if (!user) throw new ApiError("You are signed out. Sign in again.", 401);

  const token = await user.getIdToken(forceRefresh);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    throw new ApiError(
      err.name === "AbortError"
        ? "The server took too long to respond. Try again."
        : `Cannot reach the server at ${API_URL}. Check that the backend is running and try again.`,
      0
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function request(path, options) {
  if (URL_PROBLEM) throw new ApiError(URL_PROBLEM, 0);

  let res = await send(path, options);
  // A 401 can mean the cached token just expired, so retry once with a fresh one.
  if (res.status === 401) res = await send(path, options, true);

  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  let data = null;
  if (isJson) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    throw new ApiError(data?.error || `The server returned an error (${res.status}). Check that VITE_API_URL points to the backend.`, res.status);
  }
  if (!isJson) {
    throw new ApiError("The server sent an unexpected response. Check that VITE_API_URL points to the backend.", res.status);
  }
  return data;
}

export const api = {
  listExpenses: async () => {
    const data = await request("/api/expenses");
    if (!Array.isArray(data)) throw new ApiError("The server sent an unexpected response for expenses.", 500);
    return data;
  },
  createExpense: (body) => request("/api/expenses", { method: "POST", body }),
  updateExpense: (id, body) => request(`/api/expenses/${id}`, { method: "PUT", body }),
  deleteExpense: (id) => request(`/api/expenses/${id}`, { method: "DELETE" }),
  getBudget: () => request("/api/budget"),
  setBudget: (monthlyBudget) => request("/api/budget", { method: "PUT", body: { monthlyBudget } }),
  // The host sometimes rejects a request with "too many requests", so try once more.
  assistant: async (body) => {
    const call = () => request("/api/assistant", { method: "POST", body });
    try {
      return await call();
    } catch (err) {
      if (err.status !== 0) throw err;
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return call();
    }
  },
  deleteAccountData: () => request("/api/account", { method: "DELETE" }),
};
