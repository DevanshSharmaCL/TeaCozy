const jwt = require("jsonwebtoken");
const AuthModel = require("../model/Auth.model");

const verifyAccessToken = async (req, res, next) => {
  const token = req.cookies.AccessToken;
  if (!token) return res.status(401).json({ message: "Not authenticated" });

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
    const user = await AuthModel.findById(decoded.id).select("-Password");
    if (!user) return res.status(401).json({ message: "User not found" });

    req.user = user; // available in every controller after this ,

    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired access token" });
  }
};

module.exports = { verifyAccessToken };
