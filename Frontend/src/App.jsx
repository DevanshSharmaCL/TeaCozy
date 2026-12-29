import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Chat from "./Pages/Chat";
import Login from "./Pages/Login";
import Register from "./Pages/Register";
import MainLayout from "./Components/MainLayout";
import ProtectedRoute from "./Components/ProtectedRoute";
import { AuthProvider } from "./Context/AuthContext";
import { SocketProvider } from "./Context/SocketContext";
import GuestRoutes from "./Components/GuestRoutes";

const routes = createBrowserRouter([
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <Chat />,
      },
    ],
  },

    {
    path: "/login",
    element: (
      <GuestRoutes>
        <Login />
      </GuestRoutes>
    ),
  },
  {
    path: "/register",
    element: (
      <GuestRoutes>
        <Register />
      </GuestRoutes>
    ),
  },

]);
const App = () => {
  return (
    <AuthProvider>
      <SocketProvider>
        <RouterProvider router={routes} />
      </SocketProvider>
    </AuthProvider>
  );
};

export default App;