const AuthModel = require("../model/Auth.model");
const imagekit = require("../utils/Image");

const SafeProfile = (u) => ({
  _id: u._id,
  UserName: u.UserName,
  DisplayName: u.DisplayName || u.UserName,
  Email: u.Email,
  ProfilePic: u.ProfilePic,
});

//=======READ=======
const GetProfile = (req, res) => {
  res.status(200).json({
    message: "Ur Profile",
    User: SafeProfile(req.user),
  });
};

//=======UPDATE=======
const UpdateProfile = async (req, res) => {
   console.log("1. controller reached", req.body, !!req.file);
  const { DisplayName } = req.body;

  if (DisplayName === undefined && !req.file) {
    return res.status(400).json({ message: "Send a name, a picture, or both" });
  }

  const Updates = {};
  if (DisplayName !== undefined) Updates.DisplayName = DisplayName;

  const OldFileID = req.user.ProfilePic?.fileId;

  if (req.file) {
    console.log("2. before upload, size:", req.file.size);

    const result = await imagekit.upload({
      file: req.file.buffer,
      fileName: `profile_${req.user._id}`,
      folder: "/Chat-App/Profile-pic",
    });
    Updates.ProfilePic = { url: result.url, fileId: result.fileId };
    console.log("3. after upload:", result.url);
  }

  const User = await AuthModel.findByIdAndUpdate(req.user._id, Updates, {
    new: true,
    runValidators: true,
  });

  // delete the previous custom pic only after the new one is saved
  if (req.file && OldFileID) {
    imagekit
      .deleteFile(OldFileID)
      .catch((e) => console.log("Old pic delete failed:", e.message));
  }

  res.status(200).json({ message: "Profile updated", User: SafeProfile(User) });
};

//=======DELETE=======
const RemoveProfilePic = async (req, res) => {
  const OldFileID = req.user.ProfilePic?.fileId;

  if (!OldFileID) {
    return res.status(400).json({ message: "You already have the default image" });
  }

  const User = await AuthModel.findByIdAndUpdate(
    req.user._id,
    { ProfilePic: { url: process.env.DEFAULT_PROFILE_PIC, fileId: null } },
    { new: true },
  );

  imagekit
    .deleteFile(OldFileID)
    .catch((e) => console.log("Pic delete failed:", e.message));

  res.status(200).json({ message: "Picture removed", User: SafeProfile(User) });
};

module.exports = { GetProfile, UpdateProfile, RemoveProfilePic };