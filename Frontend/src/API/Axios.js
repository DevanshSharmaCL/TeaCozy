import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // send httpOnly cookies with every request
});

// Response interceptor: catches 401 errors and silently refreshes the token
api.interceptors.response.use(
  (response) => {
    // If the request succeeded, just pass the response through
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // If error is 401, not already retried, and NOT the login/refresh route itself
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url.includes("/auth/log") &&
      !originalRequest.url.includes("/auth/refresh")
    ) {
      originalRequest._retry = true; // Mark as retried so we don't loop forever

      try {
        // Silently ask the backend for a new access token using the refresh cookie
        await api.post("/auth/refresh");

        // Retry the original request with the fresh token!
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh token is also expired or invalid. User must log in again.
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;