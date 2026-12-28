import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import {
  RefreshSession,
  REFRESHABLE_AUTH_CODES,
  TERMINAL_AUTH_CODES,
} from "../API/Axios";

export const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

const MAX_AUTH_RETRIES = 3;

// Exponential backoff with jitter so thousands of clients don't hit /refresh at once
const CalcBackoffWithJitter = (attempt) => {
  if (attempt <= 1) {
    // First retry is near-instant with small jitter (0-300ms)
    return Math.floor(Math.random() * 300);
  }
  const baseDelay = Math.min(1000 * 2 ** (attempt - 1), 8000); // 2s, 4s, 8s cap
  return Math.floor(baseDelay * (0.5 + Math.random() * 0.5)); // 50%-100% jitter
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { authUser, setAuthUser } = useAuth();
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    if (!authUser) {
      return;
    }

    let isCleanedUp = false;
    let isRefreshingAuth = false;
    let authRetryCount = 0;
    let retryTimer = null;

    // 1. Connect with built-in exponential backoff + jitter for network drops
    const newSocket = io(import.meta.env.VITE_SOCKET_URL || undefined, {
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,    // bounded network retries
      reconnectionDelay: 1000,     // starts at 1s
      reconnectionDelayMax: 15000, // caps at 15s
      randomizationFactor: 0.5,    // +-50% jitter
    });

    newSocket.on("connect", () => {
      console.log("Socket connected! ID:", newSocket.id);
      // Connection healthy -> reset bounded auth retry counter
      authRetryCount = 0;
      isRefreshingAuth = false;
    });

    newSocket.on("users:online", (userIds) => {
      setOnlineUsers(userIds);
    });

    newSocket.on("connect_error", (err) => {
      const code = err.data?.code;
      console.error("Socket error:", code || err.message);

      // Terminal auth failure (e.g., user deleted) -> open circuit & log out immediately
      if (code && TERMINAL_AUTH_CODES.has(code)) {
        newSocket.disconnect();
        if (!isCleanedUp) setAuthUser(null);
        return;
      }

      // Not an auth error (e.g., server restarting / Wi-Fi blip) -> let Socket.IO auto-reconnect
      if (!code || !REFRESHABLE_AUTH_CODES.has(code)) {
        return;
      }

      // Already refreshing in-flight -> skip duplicate trigger
      if (isRefreshingAuth) return;

      // Circuit breaker: stop after bounded retries
      if (authRetryCount >= MAX_AUTH_RETRIES) {
        console.error("Socket auth retry limit reached -> logging out");
        newSocket.disconnect();
        if (!isCleanedUp) setAuthUser(null);
        return;
      }

      isRefreshingAuth = true;
      authRetryCount += 1;

      // Pause Socket.IO's automatic reconnect while we refresh the token cleanly
      newSocket.disconnect();

      const delay = CalcBackoffWithJitter(authRetryCount);
      retryTimer = setTimeout(async () => {
        if (isCleanedUp) return;

        try {
          // Shared single-flight refresh (coordinated with Axios!)
          await RefreshSession();
          isRefreshingAuth = false;
          if (!isCleanedUp) {
            newSocket.connect(); // Reconnect with the fresh 5-minute cookie
          }
        } catch (refreshErr) {
          isRefreshingAuth = false;
          const refreshCode = refreshErr.code || refreshErr.response?.data?.code;

          // Terminal session death or open circuit -> kick cleanly to /login
          if (
            TERMINAL_AUTH_CODES.has(refreshCode) ||
            authRetryCount >= MAX_AUTH_RETRIES
          ) {
            if (!isCleanedUp) setAuthUser(null);
            return;
          }

          // Transient network error during refresh -> let socket dial again on next cycle
          if (!isCleanedUp) {
            newSocket.connect();
          }
        }
      }, delay);
    });

    setSocket(newSocket);

    // 3. Cleanup on logout or unmount
    return () => {
      isCleanedUp = true;
      if (retryTimer) clearTimeout(retryTimer);
      newSocket.disconnect();
      setSocket(null);
      setOnlineUsers([]);
    };
  }, [authUser, setAuthUser]);

  return (
    <SocketContext.Provider value={{ socket, onlineUsers }}>
      {children}
    </SocketContext.Provider>
  );
};
