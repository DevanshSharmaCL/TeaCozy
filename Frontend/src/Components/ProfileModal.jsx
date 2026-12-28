import { useState } from "react";
import api from "../API/Axios";
import { useAuth } from "../Context/AuthContext";
import { AiOutlineClose } from "react-icons/ai";

const ProfileModal = ({ isOpen, onClose }) => {
  const { authUser, setAuthUser } = useAuth();
  const [displayName, setDisplayName] = useState(authUser?.DisplayName || authUser?.UserName || "");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(authUser?.ProfilePic?.url || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setError("Image size must be under 2MB");
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setError("");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      if (displayName.trim()) {
        formData.append("DisplayName", displayName.trim());
      }
      if (selectedFile) {
        formData.append("ProfilePic", selectedFile);
      }

      const res = await api.patch("/profile", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setAuthUser(res.data.User);
      setSuccess("Profile updated successfully!");
      setTimeout(() => {
        setSuccess();
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const handleRemovePic = async () => {
    if (!window.confirm("Reset profile picture to default?")) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.delete("/profile/picture");
      setAuthUser(res.data.User);
      setPreviewUrl(res.data.User.ProfilePic?.url || "");
      setSelectedFile(null);
      setSuccess("Picture reset to default!");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to remove picture");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <AiOutlineClose />
        </button>

        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-6">
          Your Profile
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 rounded-xl text-sm border border-red-200 dark:border-red-900">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl text-sm border border-emerald-200 dark:border-emerald-900">
            {success}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div className="flex flex-col items-center gap-3">
            <div className="relative group">
              <img
                src={previewUrl || "https://ik.imagekit.io/default.jpg"}
                alt="Profile Avatar"
                className="w-24 h-24 rounded-full object-cover ring-4 ring-indigo-500/20 shadow-md"
              />
              <label
                htmlFor="avatar-upload"
                className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center text-white text-xs opacity-0 group-hover:opacity-100 cursor-pointer transition font-medium"
              >
                Change
              </label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="flex gap-2">
              <label
                htmlFor="avatar-upload"
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Upload new picture
              </label>
              <span className="text-xs text-slate-400">•</span>
              <button
                type="button"
                onClick={handleRemovePic}
                className="text-xs text-red-500 hover:underline"
              >
                Remove
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Username
            </label>
            <input
              type="text"
              disabled
              value={`@${authUser?.UserName || ""}`}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-not-allowed text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              maxLength={30}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-md shadow-indigo-500/20 disabled:opacity-50 transition"
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileModal;
