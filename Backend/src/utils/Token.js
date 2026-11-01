const jwt = require("jsonwebtoken");
const crypto = require("crypto"); // built into Node, no install needed

const FIFTEEN_MIN = 15 * 60 * 1000;
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

const GenAccessToken = (UserId) => {
  return jwt.sign({ id: UserId }, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: "15m",
  });
};

const GenRefreshToken = (UserId) => {
  return jwt.sign({ id: UserId }, process.env.REFRESH_TOKEN_SECRET, {
    expiresIn: "7d",
    jwtid: crypto.randomUUID(), // random id, so every refresh token is unique
  });
};

// turns a token into a fingerprint; we store this in MongoDB, never the real token
const HashToken = (Token) => {
  return crypto.createHash("sha256").update(Token).digest("hex");
};

// day pass: sent with every request, the browser deletes it after 15 minutes
const AccessCookieToken = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  maxAge: FIFTEEN_MIN,
};

// membership card: sent ONLY to /api/auth routes, the browser keeps it for 7 days
const RefreshCookieToken = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/api/auth",
  maxAge: SEVEN_DAYS,
};

module.exports = {
  GenAccessToken,
  GenRefreshToken,
  HashToken,
  AccessCookieToken,
  RefreshCookieToken,
};
