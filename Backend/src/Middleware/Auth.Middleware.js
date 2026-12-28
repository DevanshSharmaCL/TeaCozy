const jwt = require("jsonwebtoken");
const AuthModel = require("../model/Auth.model");

const verifyAccessToken = async (req, res, next) => {
  const token = req.cookies.AccessToken;
  if (!token) {
    return res.status(401).json({
      message: "Not authenticated",
      code: "NO_ACCESS_TOKEN",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
    const user = await AuthModel.findById(decoded.id).select("-Password");
    if (!user) {
      return res.status(401).json({
        message: "User not found",
        code: "USER_NOT_FOUND",
      });
    }

    req.user = user; // available in every controller after this
    next();
  } catch (err) {
    const isExpired = err.name === "TokenExpiredError";
    return res.status(401).json({
      message: isExpired ? "Access token expired" : "Invalid access token",
      code: isExpired ? "ACCESS_TOKEN_EXPIRED" : "INVALID_ACCESS_TOKEN",
    });
  }
};

module.exports = { verifyAccessToken };