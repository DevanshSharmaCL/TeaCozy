const multer = require("multer");

const Upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG, and WebP images are allowed!"), false);
    }
  },
});

const UploadProfilePic = (req, res, next) => {
  Upload.single("ProfilePic")(req, res, (err) => {
    if (err) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "Image must be under 2MB"
          : err.message;
      return res.status(400).json({ message });
    }
    next();
  });
};

module.exports = { UploadProfilePic };
