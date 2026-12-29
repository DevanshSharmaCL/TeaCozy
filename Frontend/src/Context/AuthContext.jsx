import { createContext, useContext, useState, useEffect } from "react";
import api, { ResetAuthCircuit, SetOnSessionExpired } from "../API/Axios";

export const AuthContext = createContext();

export const useAuth = () => {
    return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
    const [authUser, setAuthUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // If Axios hits a terminal session failure anywhere in the app, log out cleanly
    useEffect(() => {
        SetOnSessionExpired(() => setAuthUser(null));
        return () => SetOnSessionExpired(null);
    }, []);

    // Any fresh login (password or future Google OAuth) resets the auth circuit breaker
    useEffect(() => {
        if (authUser) {
            ResetAuthCircuit();
        }
    }, [authUser]);

    useEffect(() => {
        const checkAuth = async () => {
            try {
                const res = await api.get("/auth/getme");
                setAuthUser(res.data.User);
            } catch (err) {
                setAuthUser(null);
            } finally {
                setLoading(false);
            }
        };

        checkAuth();
    }, []);

    const value = {
        authUser,
        setAuthUser,
        loading,
        isLoggedIn: !!authUser,
    };

    return (
        <AuthContext.Provider value={value}>
            {loading ? (
                <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-indigo-600 font-semibold text-sm">
                    Loading your chat space...
                </div>
            ) : (
                children
            )}
        </AuthContext.Provider>
    );
};
