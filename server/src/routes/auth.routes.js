const express = require("express");
const authRouter = express.Router();


const {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser,
    getProfile,
    updateProfile,
    updatePassword,
} = require("../controller/auth.controller");
const authUserMiddleware = require("../middleware/auth.middleware");
const profileImageUpload = require("../middleware/profile-image.middleware");

function handleProfileImageUpload(req, res, next) {
    profileImageUpload.single("profileImage")(req, res, (error) => {
        if (error) {
            return res.status(400).json({ message: error.message });
        }
        next();
    });
}

authRouter.post("/register", registerUser);
authRouter.post("/login", loginUser);
authRouter.post("/logout", logoutUser);
authRouter.get("/current-user", authUserMiddleware, getCurrentUser);
authRouter.get("/profile", authUserMiddleware, getProfile);
authRouter.put(
    "/profile",
    authUserMiddleware,
    handleProfileImageUpload,
    updateProfile,
);
authRouter.patch("/profile/password", authUserMiddleware, updatePassword);


module.exports = authRouter;    