import { useEffect, useState, useRef } from "react";
import api from "../API/Axios";
import { useAuth } from "../Context/AuthContext";
import { useSocket } from "../Context/SocketContext";
import { BsThreeDots } from "react-icons/bs";
import { FaInfo } from "react-icons/fa6";
import { MdEdit } from "react-icons/md";
import { MdOutlineContentCopy } from "react-icons/md";
import { FaTrash } from "react-icons/fa";



function Chat() {
  const { authUser } = useAuth();
  const { socket, onlineUsers, isConnected } = useSocket();

  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Modals & Menu States
  const [activeDropdownMsgId, setActiveDropdownMsgId] = useState(null);
  const [infoModalMessage, setInfoModalMessage] = useState(null);
  const [editingModalMessage, setEditingModalMessage] = useState(null);
  const [editText, setEditText] = useState("");
  const [editError, setEditError] = useState("");

  const messagesEndRef = useRef(null);

  // 1. Fetch contacts list
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await api.get("/auth/users");
        setUsers(res.data.Users || []);
      } catch (err) {
        console.error("Failed to load contacts:", err);
      } finally {
        setLoadingUsers(false);
      }
    };
    fetchUsers();
  }, []);

  // 2. Fetch messages when selecting a user
  useEffect(() => {
    if (!selectedUser) return;

    const fetchMessages = async () => {
      setLoadingMessages(true);
      try {
        const res = await api.get(`/messages/${selectedUser._id}`);
        setMessages(res.data.messages || []);
      } catch (err) {
        console.error("Failed to load messages:", err);
      } finally {
        setLoadingMessages(false);
      }
    };

    fetchMessages();
  }, [selectedUser]);

  // 3. Socket event listeners
  useEffect(() => {
    if (!socket || !selectedUser) return;

    const currentChatId = String(selectedUser._id);
    const myId = String(authUser?._id);

    const onNewMessage = (msg) => {
      const sId = String(msg.sender?._id || msg.sender);
      const rId = String(msg.receiver?._id || msg.receiver);

      const isThisConversation =
        (sId === myId && rId === currentChatId) ||
        (sId === currentChatId && rId === myId);

      if (isThisConversation) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === msg._id)) return prev;
          return [...prev, msg];
        });
      }
    };

    const onEditedMessage = (updatedMsg) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === updatedMsg._id ? updatedMsg : m))
      );
    };

    const onDeletedMessage = ({ _id }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m._id === _id ? { ...m, isDeleted: true, text: undefined } : m
        )
      );
    };

    let wasDisconnected = false;

    const onDisconnect = () => {
      wasDisconnected = true;
    };

    // Resync missed messages automatically after a network drop or token-refresh reconnect
    const onReconnectSync = async () => {
      if (!wasDisconnected) return;
      wasDisconnected = false;

      try {
        const res = await api.get(`/messages/${currentChatId}`);
        const freshMessages = res.data.messages || [];
        setMessages((prev) => {
          // Merge by _id so updates/deletes are reflected and no duplicates appear
          const byId = new Map(prev.map((m) => [m._id, m]));
          for (const msg of freshMessages) {
            byId.set(msg._id, msg);
          }
          return Array.from(byId.values()).sort(
            (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
          );
        });
      } catch (err) {
        console.error("Failed to resync messages after reconnect:", err);
      }
    };

    socket.on("message:new", onNewMessage);
    socket.on("message:edited", onEditedMessage);
    socket.on("message:deleted", onDeletedMessage);
    socket.on("disconnect", onDisconnect);
    socket.on("connect", onReconnectSync);

    return () => {
      socket.off("message:new", onNewMessage);
      socket.off("message:edited", onEditedMessage);
      socket.off("message:deleted", onDeletedMessage);
      socket.off("disconnect", onDisconnect);
      socket.off("connect", onReconnectSync);
    };
  }, [socket, selectedUser, authUser]);

  // 4. Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // User selection handler (avoids cascading render inside useEffect)
  const handleSelectUser = (u) => {
    setSelectedUser(u);
    setInputText("");
    setActiveDropdownMsgId(null);
  };

  // 5. Send message (guarded against offline buffering & rapid double-clicks)
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !selectedUser || !socket || !isConnected || isSending) return;

    setIsSending(true);
    socket
      .timeout(5000)
      .emit(
        "message:send",
        { receiverId: selectedUser._id, text: inputText.trim() },
        (err, res) => {
          setIsSending(false);
          if (err) {
            alert("Message timed out — check your connection and try again.");
            return;
          }
          if (!res?.ok) {
            if (res?.code !== "ACCESS_TOKEN_EXPIRED") {
              alert(res?.message || "Failed to send");
            }
          } else {
            setInputText("");
          }
        }
      );
  };

  // 6. Edit message submission
  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editText.trim()) {
      setEditError("Message cannot be empty");
      return;
    }
    if (!editingModalMessage || !socket) return;

    socket.emit(
      "message:edit",
      { messageId: editingModalMessage._id, text: editText.trim() },
      (res) => {
        if (!res?.ok) {
          setEditError(res?.message || "Edit time is over (15 minutes)");
        } else {
          setEditingModalMessage(null);
          setEditText("");
          setEditError("");
        }
      }
    );
  };

  // 7. Delete message
  const handleDelete = (messageId) => {
    setActiveDropdownMsgId(null);
    if (!window.confirm("Are you sure you want to delete this message?")) return;
    socket.emit("message:delete", { messageId }, (res) => {
      if (!res?.ok) alert(res?.message || "Failed to delete");
    });
  };

  // 8. Copy message
  const handleCopy = (text) => {
    setActiveDropdownMsgId(null);
    if (text) navigator.clipboard.writeText(text);
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleDocumentClick = () => setActiveDropdownMsgId(null);
    window.addEventListener("click", handleDocumentClick);
    return () => window.removeEventListener("click", handleDocumentClick);
  }, []);

  const isSelectedOnline = selectedUser ? onlineUsers.includes(String(selectedUser._id)) : console.log("Not selected")

  return (
    <div className="flex h-full m-2 border-2 border-red-500 overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans">
      {/* LEFT COLUMN: Contacts List */}
      <div className="w-80 md:w-96 m-2 border-2 border-red-500 dark:flex flex-col bg-white dark:bg-slate-900 shrink-0 select-none">
        <div className="p-[12.5px] border-b flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">TeaCozy</h1>
            <p className="text-xs text-slate-400 mt-0.5">Chit Chat with tea</p>
          </div>

        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-2">
          {loadingUsers ? (
            <div className="p-8 text-center text-slate-400 text-sm animate-pulse">
              Loading contacts...
            </div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              No contacts found yet.
            </div>
          ) : (
            users.map((u) => {
              const isSelected = selectedUser?._id === u._id;
              const isOnline = onlineUsers.includes(String(u._id))
              return (
                <div
                  key={u._id}
                  onClick={() => handleSelectUser(u)}
                  className={`flex items-center gap-3.5 p-3.5 rounded-2xl cursor-pointer transition-all ${isSelected
                    ? "bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-900 dark:text-indigo-100 font-medium"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200"
                    }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={u.ProfilePic?.url || "https://ik.imagekit.io/default.jpg"}
                      alt={u.DisplayName || u.UserName}
                      className="w-12 h-12 rounded-2xl object-cover ring-2 ring-slate-200 dark:ring-slate-700"
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 border-2 border-white dark:border-slate-900 rounded-full ${isOnline ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold truncate">
                        {u.DisplayName || u.UserName}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      @{u.UserName}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Chat Pane */}
      <div className="flex-1 flex flex-col border-2 border-blue-500 m-2 bg-slate-50 dark:bg-slate-950 min-w-0 relative">
        {selectedUser ? (
          <>
            {/* Header */}
            <div className="h-18 px-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 shadow-xs z-10 m-2 border-2 border-red-500">
              <div className="flex items-center gap-4">
                <div>
                  <img
                    src={selectedUser.ProfilePic?.url || "https://ik.imagekit.io/default.jpg"}
                    alt={selectedUser.DisplayName || selectedUser.UserName}
                    className="w-11 h-11 rounded-2xl object-cover ring-2 ring-slate-200 dark:ring-slate-700"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {selectedUser.DisplayName || selectedUser.UserName}
                  </h3>
                  <div className={`flex text-xs font-medium m-0.5 ${isSelectedOnline
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-400"
                    }`}
                  >
                    {isSelectedOnline ? "Online" : "Offline"}
                  </div>
                </div>
              </div>
            </div>

            {/* Reconnecting Banner when socket is offline */}
            {!isConnected && (
              <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-medium text-center shrink-0">
                Connection lost — reconnecting...
              </div>
            )}

            {/* Messages Scroll Area */}
            <div className="flex-1 p-6 overflow-y-auto space-y-4">
              {loadingMessages ? (
                <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                  Loading conversation history...
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400">
                  <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-2xl mb-3 shadow-inner">
                    ??
                  </div>
                  <p className="text-sm font-medium">No messages yet.</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Say hello to {selectedUser.DisplayName || selectedUser.UserName}!
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const sId = String(m.sender?._id || m.sender);
                  const isMine = sId === String(authUser?._id);
                  const isDropdownOpen = activeDropdownMsgId === m._id;

                  return (
                    <div
                      key={m._id}
                      className={`flex flex-col ${isMine ? "items-end" : "items-start"} group relative`}
                    >
                      {/* Message Bubble + Actions wrapper */}
                      <div className="flex items-center gap-2 max-w-[75%] md:max-w-[65%]">
                        {/* Dropdown toggle button (if mine and not deleted) */}
                        {isMine && !m.isDeleted && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDropdownMsgId(isDropdownOpen ? null : m._id);
                              }}
                              className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 opacity-0 group-hover:opacity-100 transition duration-150"
                              title="Message options"
                            >
                              <BsThreeDots />
                            </button>

                            {/* Dropdown Menu */}
                            {isDropdownOpen && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 bottom-full mb-2 w-36 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100 text-xs font-medium"
                              >
                                {/* 1. Info Option */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInfoModalMessage(m);
                                    setActiveDropdownMsgId(null);
                                  }}
                                  className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200"
                                >
                                  <FaInfo />
                                  <span>Info</span>
                                </button>

                                {/* 2. Edit Option */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingModalMessage(m);
                                    setEditText(m.text || "");
                                    setEditError("");
                                    setActiveDropdownMsgId(null);
                                  }}
                                  className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-indigo-600 dark:text-indigo-400"
                                >
                                  <MdEdit />
                                  <span>Edit</span>
                                </button>

                                {/* 3. Copy Option */}
                                <button
                                  type="button"
                                  onClick={() => handleCopy(m.text)}
                                  className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200"
                                >
                                  <MdOutlineContentCopy />
                                  <span>Copy</span>
                                </button>

                                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

                                {/* 4. Delete Option */}
                                <button
                                  type="button"
                                  onClick={() => handleDelete(m._id)}
                                  className="w-full text-left px-3.5 py-2 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 text-red-600"
                                >
                                  <FaTrash />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Bubble */}
                        <div
                          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-xs ${m.isDeleted
                            ? "bg-slate-200/60 dark:bg-slate-800/60 text-slate-400 italic"
                            : isMine
                              ? "bg-indigo-600 text-white rounded-br-xs"
                              : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 rounded-bl-xs"
                            }`}
                        >
                          {m.isDeleted ? (
                            <div className="flex items-center gap-1.5">
                              <span>??</span>
                              <span>This message was deleted</span>
                            </div>
                          ) : (
                            <div>
                              <p className="break-words select-text">{m.text}</p>
                              {m.editedAt && (
                                <span className="block text-[10px] opacity-70 text-right mt-1 font-sans">
                                  (edited)
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Timestamp */}
                      <span className="text-[10px] text-slate-400 mt-1 px-1 select-none">
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Send Message Bar */}
            <form
              onSubmit={handleSendMessage}
              className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0"
            >
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder={isConnected ? "Type your message..." : "Reconnecting..."}
                  value={inputText}
                  disabled={!isConnected}
                  onChange={(e) => setInputText(e.target.value)}
                  className="flex-1 px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none text-sm disabled:opacity-50 transition"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || !isConnected || isSending}
                  className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm shadow-md shadow-indigo-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {!isConnected ? "Offline" : isSending ? "Sending..." : "Send"}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <div className="w-18 h-18 rounded-3xl bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-3xl mb-4 shadow-inner">
              ??
            </div>
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-300">
              No Conversation Selected
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Choose a contact from the left list to start chatting
            </p>
          </div>
        )}
      </div>

      {/* POPUP 1: Message Info Modal */}
      {infoModalMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 relative">
            <button
              onClick={() => setInfoModalMessage(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              ?
            </button>

            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
              ?? Message Info
            </h3>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-slate-400 block mb-1">Message Preview:</span>
                <p className="text-slate-800 dark:text-slate-200 font-medium line-clamp-3">
                  "{infoModalMessage.text}"
                </p>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Sent & Delivered:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {new Date(infoModalMessage.createdAt).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Seen Status:</span>
                <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400">
                  <span>??</span> Seen
                </span>
              </div>

              {infoModalMessage.editedAt && (
                <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 font-medium">Last Edited:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {new Date(infoModalMessage.editedAt).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setInfoModalMessage(null)}
              className="mt-6 w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-xs transition"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* POPUP 2: Edit Message Modal */}
      {editingModalMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 relative">
            <button
              onClick={() => {
                setEditingModalMessage(null);
                setEditError("");
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              ?
            </button>

            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
              ?? Edit Message
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Messages can only be edited within 15 minutes of sending.
            </p>

            {editError && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-red-600 dark:text-red-400 text-xs">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <textarea
                  rows={3}
                  value={editText}
                  onChange={(e) => {
                    setEditText(e.target.value);
                    if (editError) setEditError("");
                  }}
                  placeholder="Enter updated message..."
                  className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm resize-none"
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingModalMessage(null);
                    setEditError("");
                  }}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editText.trim()}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-md shadow-indigo-500/20 disabled:opacity-40 transition"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Chat;
