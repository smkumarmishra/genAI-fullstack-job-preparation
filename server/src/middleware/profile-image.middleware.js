const multer = require("multer");

const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];

const profileImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 1024 * 1024,
    fields: 5,
    fieldSize: 1024,
    parts: 6,
  },
  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      callback(new Error("Profile image must be PNG, JPEG, or WebP."));
      return;
    }

    callback(null, true);
  },
});

module.exports = profileImageUpload;
