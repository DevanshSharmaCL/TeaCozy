import axios from "axios";

// Machine-readable error codes shared between Axios and SocketContext
export const REFRESHABLE_AUTH_CODES = new Set([
  "NO_ACCESS_TOKEN",
  "ACCESS_TOKEN_EXPIRED",
  "INVALID_ACCESS_TOKEN",
]);

export const TERMINAL_AUTH_CODES = new Set([
  "NO_REFRESH_TOKEN",
  "SESSION_EXPIRED",
  "USER_NOT_FOUND",
  "CIRCUIT_OPEN",
]);

// Single-flight lock + Circuit Breaker state (shared by HTTP & Socket.IO)
let RefreshPromise = null;
let CircuitOpen = false;
let ConsecutiveFailures = 0;
let OnSessionExpired = null;
const MAX_REFRESH_FAILURES = 3;

export const SetOnSessionExpired = (callback) => {
  OnSessionExpired = callback;
};

export const ResetAuthCircuit = () => {
  CircuitOpen = false;
  ConsecutiveFailures = 0;
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // send httpOnly cookies with every request
});

/**
 * Shared Single-Flight Refresh:
 * If 10 API calls + Socket.IO all need a fresh token at the same millisecond,
 * ONLY ONE POST /auth/refresh hits the server; everyone else awaits the same Promise.
 */
export const RefreshSession = () => {
  // Circuit breaker: stop hammering the server if session is dead or stuck failing
  if (CircuitOpen) {
    const err = new Error("Auth circuit breaker is open");
    err.code = "CIRCUIT_OPEN";
    return Promise.reject(err);
  }

  // Already refreshing? Join the existing waiting room
  if (RefreshPromise) {
    return RefreshPromise;
  }

  RefreshPromise = api
    .post("/auth/refresh")
    .then((res) => {
      ResetAuthCircuit();
      return res;
    })
    .catch((err) => {
      const code = err.response?.data?.code;
      ConsecutiveFailures += 1;

      // Trip the circuit breaker immediately on terminal auth codes, or after max failures
      if (TERMINAL_AUTH_CODES.has(code) || ConsecutiveFailures >= MAX_REFRESH_FAILURES) {
        CircuitOpen = true;
        if (typeof OnSessionExpired === "function") {
          OnSessionExpired();
        }
      }

      // Attach machine-readable code directly on the error object for callers
      if (code) err.code = code;
      throw err;
    })
    .finally(() => {
      RefreshPromise = null;
    });

  return RefreshPromise;
};

// Response interceptor: resets circuit on fresh login, catches recoverable 401s
api.interceptors.response.use(
  (response) => {
    // Fresh login succeeded -> close the circuit breaker so future refreshes work
    if (response.config?.url?.includes("/auth/log")) {
      ResetAuthCircuit();
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const errorCode = error.response?.data?.code;

    const isRecoverable401 =
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/log") &&
      !originalRequest.url?.includes("/auth/refresh") &&
      (!errorCode || REFRESHABLE_AUTH_CODES.has(errorCode));

    if (isRecoverable401) {
      originalRequest._retry = true; // Prevent infinite retry loops

      try {
        await RefreshSession();
        return api(originalRequest); // Retry the original request with the fresh cookie
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default api;
