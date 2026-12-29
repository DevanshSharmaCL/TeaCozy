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
    return Math.floor(Math.random() * 300); // 0-300ms quick jitter on first retry
  }
  const baseDelay = Math.min(1000 * 2 ** (attempt - 1), 8000); // 2s, 4s, 8s cap
  return Math.floor(baseDelay * (0.5 + Math.random() * 0.5)); // 50%-100% jitter
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const { authUser, setAuthUser } = useAuth();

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

    // Shared helper to refresh expired 5m token and reconnect cleanly
    const triggerAuthRefresh = () => {
      if (isRefreshingAuth || isCleanedUp) return;

      if (authRetryCount >= MAX_AUTH_RETRIES) {
        console.error("Socket auth retry limit reached -> logging out");
        newSocket.disconnect();
        if (!isCleanedUp) setAuthUser(null);
        return;
      }

      isRefreshingAuth = true;
      authRetryCount += 1;

      // Pause auto-reconnect while refreshing so we don't fire duplicate handshakes
      newSocket.disconnect();

      const delay = CalcBackoffWithJitter(authRetryCount);
      retryTimer = setTimeout(async () => {
        if (isCleanedUp) return;

        try {
          await RefreshSession(); // Shared single-flight refresh (coordinated with Axios!)
          isRefreshingAuth = false;
          if (!isCleanedUp) {
            newSocket.connect();
          }
        } catch (refreshErr) {
          isRefreshingAuth = false;
          const refreshCode = refreshErr.code || refreshErr.response?.data?.code;

          if (
            TERMINAL_AUTH_CODES.has(refreshCode) ||
            authRetryCount >= MAX_AUTH_RETRIES
          ) {
            if (!isCleanedUp) setAuthUser(null);
            return;
          }

          if (!isCleanedUp) {
            newSocket.connect();
          }
        }
      }, delay);
    };

    newSocket.on("connect", () => {
      console.log("Socket connected! ID:", newSocket.id);
      authRetryCount = 0;
      isRefreshingAuth = false;
      if (!isCleanedUp) setIsConnected(true);
    });

    newSocket.on("disconnect", () => {
      if (!isCleanedUp) setIsConnected(false);
    });

    newSocket.on("users:online", (userIds) => {
      setOnlineUsers(userIds);
    });

    // Fired by server when an already-open socket's 5-min JWT expires mid-session
    newSocket.on("auth:expired", () => {
      console.warn("Active socket token expired -> refreshing session");
      if (!isCleanedUp) setIsConnected(false);
      triggerAuthRefresh();
    });

    newSocket.on("connect_error", (err) => {
      const code = err.data?.code;
      console.error("Socket error:", code || err.message);
      if (!isCleanedUp) setIsConnected(false);

      if (code && TERMINAL_AUTH_CODES.has(code)) {
        newSocket.disconnect();
        if (!isCleanedUp) setAuthUser(null);
        return;
      }

      if (!code || !REFRESHABLE_AUTH_CODES.has(code)) {
        return; // Network drop / server restart -> let Socket.IO auto-reconnect
      }

      triggerAuthRefresh();
    });

    setSocket(newSocket);

    // 3. Cleanup on logout or unmount
    return () => {
      isCleanedUp = true;
      if (retryTimer) clearTimeout(retryTimer);
      newSocket.disconnect();
      setSocket(null);
      setIsConnected(false);
      setOnlineUsers([]);
    };
  }, [authUser, setAuthUser]);

  return (
    <SocketContext.Provider value={{ socket, onlineUsers, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};
