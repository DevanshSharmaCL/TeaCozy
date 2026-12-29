const { Server } = require("socket.io");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");
const AuthModel = require("../model/Auth.model");
const MessageModel = require("../model/Message.model");
const mongoose = require("mongoose");

const EDIT_LIMIT = 15 * 60 * 1000; // 15m in milliseconds
const DELETE_LIMIT = 24 * 60 * 60 * 1000; // 1 DAY in milliseconds

const initSocket = (httpserver) => {
  //this runs server on 5173
  const io = new Server(httpserver, {
    cors: { origin: process.env.CLIENT_URL, credentials: true },
  });
  const onlineUsers = new Map();

  // helper to attach machine-readable error codes onto Socket.IO handshake errors
  const MakeSocketError = (message, code) => {
    const err = new Error(message);
    err.data = { code };
    return err;
  };

  // this guards and run once at connect ==> basically a guard outside the building , who checks
  io.use(async (socket, next) => {
    try {
      const cookies = cookie.parseCookie(socket.handshake.headers.cookie || "");
      const token = cookies.AccessToken;

      if (!token) return next(MakeSocketError("Not authenticated", "NO_ACCESS_TOKEN"));

      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, {
        algorithms: ["HS256"],
      });

      const user = await AuthModel.findById(decoded.id).select("_id UserName");

      if (!user) return next(MakeSocketError("User not found", "USER_NOT_FOUND"));

      socket.user = user; // remember who this connection belongs to
      socket.tokenExp = decoded.exp * 1000; // enforce 5-min JWT expiry on active sockets too
      next();
    } catch (err) {
      console.log("Socket auth failed:", err.message);
      const isExpired = err.name === "TokenExpiredError";
      next(
        MakeSocketError(
          isExpired ? "Access token expired" : "Invalid access token",
          isExpired ? "ACCESS_TOKEN_EXPIRED" : "INVALID_ACCESS_TOKEN",
        ),
      );
    }
  });

  io.on("connection", (socket) => {
    //==> runs for every users
    console.log("User Connected ID =>", socket.id);

    const myId = socket.user._id.toString();
    socket.join(myId);

    const count = onlineUsers.get(myId) || 0;
    onlineUsers.set(myId, count + 1);
    io.emit("users:online", Array.from(onlineUsers.keys()));

    // Enforce JWT expiry on long-lived sockets (not just at initial handshake)
    const RejectIfTokenExpired = (ack) => {
      if (socket.tokenExp && Date.now() > socket.tokenExp) {
        ack({
          ok: false,
          code: "ACCESS_TOKEN_EXPIRED",
          message: "Session expired, refreshing...",
        });
        socket.emit("auth:expired");
        socket.disconnect(true);
        return true;
      }
      return false;
    };

    // send message on message:send event
    socket.on("message:send", async (data, ack) => {
      if (typeof ack !== "function") ack = () => {};
      if (RejectIfTokenExpired(ack)) return;
      //==> this send the message / somone wants to sned the message
      try {
        // "|| {}" stops a crash if data is missing (null/undefined)
        const { receiverId, text } = data || {};
        // receiverId must look like a real MongoDB id
        if (!mongoose.isValidObjectId(receiverId)) {
          return ack({ ok: false, message: "Invalid receiver id" });
        }
        // text must be a real string with 1-1000 characters (same rule as edit)
        if (
          typeof text !== "string" ||
          !text.trim() ||
          text.trim().length > 1000
        ) {
          return ack({
            ok: false,
            message: "Message must be 1-1000 characters",
          });
        }
        if (receiverId === myId) {
          return ack({ ok: false, message: "You cannot message yourself" });
        }

        const receiverExists = await AuthModel.exists({ _id: receiverId });

        if (!receiverExists) {
          return ack({ ok: false, message: "Receiver not found" });
        }

        const message = await MessageModel.create({
          sender: socket.user._id, // from the verified login, never from the data
          receiver: receiverId,
          text: text.trim(),
        });

        io.to(receiverId).to(myId).emit("message:new", message);
        ack({ ok: true, message });
      } catch (err) {
        console.log("message:send failed:", err.message);
        ack({ ok: false, message: "Could not send message" });
      }
    });

    // edit message on message:edit
    socket.on("message:edit", async (data, ack) => {
      if (typeof ack !== "function") ack = () => {};
      if (RejectIfTokenExpired(ack)) return;

      try {
        const { messageId, text } = data || {};

        // check the data format
        if (!mongoose.isValidObjectId(messageId)) {
          return ack({ ok: false, message: "Invalid message id" });
        }
        if (
          typeof text !== "string" ||
          !text.trim() ||
          text.trim().length > 1000
        ) {
          return ack({
            ok: false,
            message: "Message must be 1-1000 characters",
          });
        }

        // question 1: does it exist?
        const message = await MessageModel.findById(messageId);
        if (!message || message.isDeleted) {
          return ack({ ok: false, message: "Message not found" });
        }

        // question 2: is it mine?
        if (message.sender.toString() !== myId) {
          return ack({
            ok: false,
            message: "You can only edit your own messages",
          });
        }

        // question 3: is it recent enough?
        const age = Date.now() - message.createdAt.getTime();
        if (age > EDIT_LIMIT) {
          return ack({ ok: false, message: "Edit time is over (15 minutes)" });
        }

        // all good: save and announce
        message.text = text.trim();
        message.editedAt = new Date();
        await message.save();

        io.to(message.receiver.toString())
          .to(myId)
          .emit("message:edited", message);
        ack({ ok: true, message });
      } catch (err) {
        console.log("message:edit failed:", err.message);
        ack({ ok: false, message: "Could not edit message" });
      }
    });

    // delete message on message:delete
    socket.on("message:delete", async (data, ack) => {
      if (typeof ack !== "function") ack = () => {};
      if (RejectIfTokenExpired(ack)) return;

      try {
        const { messageId } = data || {};

        if (!mongoose.isValidObjectId(messageId)) {
          return ack({ ok: false, message: "Invalid message id" });
        }

        // question 1: does it exist (and isn't already deleted)?
        const message = await MessageModel.findById(messageId);
        if (!message || message.isDeleted) {
          return ack({ ok: false, message: "Message not found" });
        }

        // question 2: is it mine?
        if (message.sender.toString() !== myId) {
          return ack({
            ok: false,
            message: "You can only delete your own messages",
          });
        }

        // question 3: is it within 1 day?
        const age = Date.now() - message.createdAt.getTime();
        if (age > DELETE_LIMIT) {
          return ack({ ok: false, message: "Delete time is over (1 day)" });
        }

        // all good: mark as deleted and announce
        message.isDeleted = true;
        message.deletedAt = new Date();
        message.text = undefined;
        await message.save();

        const info = { _id: message._id };
        io.to(message.receiver.toString())
          .to(myId)
          .emit("message:deleted", info);
        ack({ ok: true, ...info });
      } catch (err) {
        console.log("message:delete failed:", err.message);
        ack({ ok: false, message: "Could not delete message" });
      }
    });

    socket.on("disconnect", () => {
      console.log("User Disconnected ID =>", socket.id);

      const current = onlineUsers.get(myId) || 0;
      if (current <= 1) {
        onlineUsers.delete(myId);
      } else {
        onlineUsers.set(myId, current - 1);
      }
      io.emit("users:online", Array.from(onlineUsers.keys()));
    });
  });
  return io;
};

module.exports = initSocket;
