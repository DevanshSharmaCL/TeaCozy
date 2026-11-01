const express = require("express");
const AuthModel = require("../model/Auth.model");
const AuthController = require("../controller/Auth.Controller");
const {
  RegisterValidation,
  LoginValidation,
} = require("../Middleware/Validate.Middleware");
const { verifyAccessToken } = require("../Middleware/Auth.Middleware");

const router = express.Router();

router.post("/reg", RegisterValidation, AuthController.RegisterUser);
router.post("/log", LoginValidation, AuthController.LoginUser);
router.post("/refresh", AuthController.RefreshAccessToken);
router.post("/logOut", AuthController.LogoutUser);
router.get("/getme", verifyAccessToken, AuthController.GetMe);

router.get("/users", verifyAccessToken, AuthController.GetAllUsers)

module.exports = router;