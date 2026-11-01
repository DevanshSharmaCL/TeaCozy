import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";

const ProtectedRoute = ({ children }) => {
    const { isLoggedIn } = useAuth();

    if (!isLoggedIn) {
        // Kick unauthenticated users straight to the login screen
        return <Navigate to="/login" replace />;
    }

    // Authenticated! Render whatever is inside (like MainLayout)
    return children;
};

export default ProtectedRoute;