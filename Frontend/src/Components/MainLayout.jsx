import { Outlet } from "react-router-dom";
import SideBar from "./SideBar";
import ProfileModal from "./ProfileModal";
import { useState } from "react";

const MainLayout = () => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <div className="flex border-2 border-red-500 m-2 h-screen
     overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      {/* Sidebar navigation */}
      <SideBar onOpenProfile={() => setIsProfileOpen(true)} />

      {/* Main child viewport */}
      <main className="flex-1 h-full min-w-0 overflow-hidden flex flex-col">
        <Outlet />
      </main>

      {/* Profile Popup Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />
    </div>
  );
};

export default MainLayout;
