const AuthModel = require("../model/Auth.model");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const {
  GenAccessToken,
  GenRefreshToken,
  HashToken,
  AccessCookieToken,
  RefreshCookieToken,
} = require("../utils/Token");

const SafeUser = (User) => {
  return {
    _id: User._id,
    UserName: User.UserName,
    DisplayName: User.DisplayName || User.UserName,
    Email: User.Email,
    ProfilePic: User.ProfilePic,
  };
};

const RegisterUser = async (req, res) => {
  const { UserName, Email, Password } = req.body;

  // 1. Validate inputs & UTF-8 byte length BEFORE querying the DB or hashing
  if (!Password || typeof Password !== "string") {
    return res.status(400).json({
      message: "Password is required",
    });
  }

  if (Buffer.byteLength(Password, "utf8") > 72) {
    return res.status(400).json({
      message:
        "Password cannot exceed 72 bytes (try using fewer characters or emojis)",
    });
  }

  const isAlreadyReg = await AuthModel.findOne({
    $or: [{ UserName }, { Email }],
  });

  if (isAlreadyReg) {
    return res.status(409).json({
      message: "User Already Registered",
      // isAlreadyReg,
    });
  }
  const HashPassword = await bcrypt.hash(Password, 10);

  const User = await AuthModel.create({
    UserName,
    DisplayName: UserName,
    Email,
    Password: HashPassword,
  });

  res.status(201).json({
    message: "User Has Been Registered",
    UserName: User.UserName,
    Email: User.Email,
  });
};

const LoginUser = async (req, res) => {
  const { Email, Password } = req.body;

  const User = await AuthModel.findOne({ Email });

  // if user not found
  if (!User) {
    return res.status(401).json({
      message: "Not Valid User",
    });
  }

  const isPasswordValid = await bcrypt.compare(Password, User.Password);

  if (!isPasswordValid) {
    return res.status(401).json({
      message: "Not Valid User",
    });
  }

  const AccessToken = GenAccessToken(User._id);
  const RefreshToken = GenRefreshToken(User._id);

  User.refreshToken = HashToken(RefreshToken); // save the fingerprint, NOT the real token
  await User.save();

  res
    .cookie("AccessToken", AccessToken, AccessCookieToken)
    .cookie("RefreshToken", RefreshToken, RefreshCookieToken) // the real card goes to the browser
    .status(200)
    .json({
      message: "Login Succesful",
      User: SafeUser(User),
    });
};

const RefreshAccessToken = async (req, res) => {
  const Token = req.cookies.RefreshToken; // the membership card, NOT the access token

  if (!Token) {
    return res.status(401).json({
      message: "No refresh token",
      code: "NO_REFRESH_TOKEN",
    });
  }

  // Question 1: is the card real and not expired?
  let Decode;
  try {
    Decode = jwt.verify(Token, process.env.REFRESH_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
  } catch (err) {
    console.log("Refresh failed:", err.message); // details stay in YOUR terminal
    return res.status(401).json({
      message: "Session expired, login again",
      code: "SESSION_EXPIRED",
    });
  }

  const User = await AuthModel.findById(Decode.id).select("+refreshToken");

  if (!User || !User.refreshToken) {
    return res.status(401).json({
      message: "Session expired, login again",
      code: "SESSION_EXPIRED",
    });
  }

  // Question 2: is it the CURRENT card? (compare fingerprints)
  if (User.refreshToken !== HashToken(Token)) {
    // real card, signed by us, but already replaced => someone copied it
    console.log("Refresh token REUSE detected for user:", User._id.toString());
    User.refreshToken = null; // cancel the session for everyone
    await User.save();
    return res.status(401).json({
      message: "Session expired, login again",
      code: "SESSION_EXPIRED",
    });
  }

  // Question 3: all good => rotate (new pass + new card)
  const NewAccessToken = GenAccessToken(User._id);
  const NewRefreshToken = GenRefreshToken(User._id);

  User.refreshToken = HashToken(NewRefreshToken); // old card's fingerprint is overwritten
  await User.save();

  res
    .cookie("AccessToken", NewAccessToken, AccessCookieToken)
    .cookie("RefreshToken", NewRefreshToken, RefreshCookieToken)
    .status(200)
    .json({ message: "Token Refreshed" });
};

const LogoutUser = async (req, res) => {
  const Token = req.cookies.RefreshToken; // the card, sent here because path is /api/auth

  if (Token) {
    // find the session whose fingerprint matches this card, and cancel it
    await AuthModel.updateOne(
      { refreshToken: HashToken(Token) },
      { $set: { refreshToken: null } },
    );
  }

  res
    .clearCookie("AccessToken", AccessCookieToken)
    .clearCookie("RefreshToken", RefreshCookieToken) // same options = same path
    .status(200)
    .json({ message: "LoggedOut" });
};

const GetMe = (req, res) => {
  const User = req.user;

  res.status(200).json({
    message: "Ur Profile",
    User: SafeUser(User),
  });
};

const GetAllUsers = async (req, res) => {
  const Users = await AuthModel.find({ _id: { $ne: req.user._id } }).select(
    "UserName DisplayName ProfilePic",
  );
  res.status(200).json({ message: "These are all the Users", Users });
};

module.exports = {
  RegisterUser,
  LoginUser,
  RefreshAccessToken,
  LogoutUser,
  GetMe,
  GetAllUsers,
};
