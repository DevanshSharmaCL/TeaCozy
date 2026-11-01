const express = require("express");
const AuthRouter = require("./routes/Auth.routes");
const ProfileRouter = require("./routes/Profile.routes");
const MessageRouter = require("./routes/Message.routes");
const CookieParser = require("cookie-parser");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cors = require('cors')

const app = express();

app.set("trust proxy", 1);

app.use(express.json());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(CookieParser());
app.use(helmet());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 tries per 15 minutes
  message: { message: "Too many attempts, try again later" },
});

app.use("/api/auth/log", authLimiter);
app.use("/api/auth/reg", authLimiter);

app.use("/api/auth", AuthRouter);
app.use("/api/profile", ProfileRouter);
app.use("/api/messages", MessageRouter);

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// unknown routes
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// any error thrown anywhere above lands here
// any error thrown anywhere above lands here
app.use((err, req, res, next) => {
  console.error("ERROR:", err); // full details stay in YOUR terminal

  // MongoDB duplicate key error (code 11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "Field";
    return res.status(409).json({
      message: `${field} already in use`,
    });
  }

  const status = err.status || 500;
  res.status(status).json({
    message: status < 500 ? err.message : "Something went wrong",
  });
});

module.exports = app;