import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

export const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const { authUser } = useAuth();

    useEffect(() => {
        // If not logged in, do nothing (socket remains null)
        if (!authUser) {
            // setSocket(null);
            return;
        }

        // 1. Establish the connection
        const newSocket = io("http://localhost:3000", {
            withCredentials: true,
        });

        newSocket.on("connect", () => {
            console.log("Socket connected! ID:", newSocket.id);
        });

        newSocket.on("connect_error", (err) => {
            console.error("Socket error:", err.message);
        });

        // 2. Publish to React state (runs once on auth change)
        setSocket(newSocket);

        // 3. Cleanup: React automatically runs this when authUser changes (logout) or unmounts
        return () => {
            newSocket.disconnect();
        };
    }, [authUser]);

    return (
        <SocketContext.Provider value={{ socket }}>
            {children}
        </SocketContext.Provider>
    );
};