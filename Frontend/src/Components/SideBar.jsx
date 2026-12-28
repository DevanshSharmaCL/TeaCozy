import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import api from "../API/Axios";
import { BsFillChatSquareTextFill } from "react-icons/bs";

const SideBar = ({ onOpenProfile }) => {
  const navigate = useNavigate();
  const { authUser, setAuthUser } = useAuth();

  const handleLogout = async () => {
    try {
      await api.post("/auth/logOut");
      setAuthUser(null);
      navigate("/login");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <aside className="w-18 md:w-20 bg-white dark:bg-slate-900 border-2 border-red-500 m-2 border-slate-200 dark:border-slate-800 flex flex-col items-center py-6 justify-between select-none shrink-0 shadow-sm z-20">
      {/* Top Branding / Logo */}
      <div className="border-2 border-red-500 flex flex-col items-center gap-6">
        <div className=" ">
          ??
        </div>

        {/* Chat NavLink */}
        <NavLink
          to="/"
          title="Chats"
          className={({ isActive }) =>
            `w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-200 text-lg ${
              isActive
                ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold shadow-inner"
                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`
          }
        >
          <BsFillChatSquareTextFill />
        </NavLink>
      </div>

      {/* Bottom Profile & Logout */}
      <div className="flex flex-col border-2 border-red-500x items-center gap-4">
        {/* Profile Avatar Button */}
        <button
          type="button"
          onClick={onOpenProfile}
          title="My Profile"
          className="relative p-1 rounded-2xl hover:ring-2 hover:ring-indigo-500 transition group"
        >
          <img
            src={authUser?.ProfilePic?.url || "https://ik.imagekit.io/default.jpg"}
            alt={authUser?.DisplayName || authUser?.UserName}
            className="w-10 h-10 rounded-xl object-cover ring-2 ring-slate-200 dark:ring-slate-700 shadow-sm"
          />
          {/* <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full" /> */}
        </button>

        {/* Logout Button */}
        <button
          type="button"
          onClick={handleLogout}
          title="Logout"
          className="  flex items-center justify-center p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition text-lg"
        >
          Logout
        </button>
      </div>
    </aside>
  );
};

export default SideBar;
