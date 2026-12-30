const jwt = require("jsonwebtoken");
const crypto = require("crypto"); // built into Node, no install needed

const FIVE_MIN = 5 * 60 * 1000;
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

let IsProd = process.env.NODE_ENV === "production";

if (IsProd) {
  console.log("In Production");
} else {
  console.log("Not In Production yet");
};

const GenAccessToken = (UserId) => {
  return jwt.sign({ id: UserId }, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: "5m",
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

// day pass: sent with every request, the browser deletes it after 5 minutes
const AccessCookieToken = {
  httpOnly: true,
  secure: IsProd,
  sameSite: IsProd ? "none" : "lax",
  maxAge: FIVE_MIN,
};

// membership card: sent ONLY to /api/auth routes, the browser keeps it for 7 days
const RefreshCookieToken = {
  httpOnly: true,
  secure: IsProd,
  sameSite: IsProd ? "none" : "lax",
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
