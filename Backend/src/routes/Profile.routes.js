const express = require("express");
const { verifyAccessToken } = require("../Middleware/Auth.Middleware");
const { ProfileValidation } = require("../Middleware/Validate.Middleware");
const { UploadProfilePic } = require("../Middleware/Upload.Middleware");
const ProfileController = require("../controller/Profile.Controller");

const router = express.Router();

router.use(verifyAccessToken); // every profile route needs login

router.get("/", ProfileController.GetProfile);
router.patch("/", UploadProfilePic, ProfileValidation, ProfileController.UpdateProfile);
router.delete("/picture", ProfileController.RemoveProfilePic);

module.exports = router;