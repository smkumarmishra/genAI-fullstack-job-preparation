const userModel = require("../model/user.model")
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const blackListTokenModel = require("../model/blacklist.model");

const jwtSecret = process.env.JWT_SECRET || "local-development-jwt-secret";

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 24 * 60 * 60 * 1000
};


async function registerUser(req, res){
    try {
        const {userName, email, password} = req.body;

        if(!userName || !email || !password){
            return res.status(400).json({message: "All fields are required"});
        }

        const isUserExist = await userModel.findOne({
            $or: [
                { userName },
                { email }
            ]
        });

        if(isUserExist){
            return res.status(400).json({message: "User already exists"});
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await userModel.create({userName, email, password: hashedPassword});

            const token = jwt.sign(
            {id: newUser._id,userName:newUser.userName,email:newUser.email},
            jwtSecret,
            {expiresIn: "1d"}
        );
        res.cookie("token", token, cookieOptions);

        return res.status(201).json({message: "User registered successfully", user:{
            id: newUser._id,
            userName: newUser.userName,
            email: newUser.email
        }});
    } catch (error) {
        console.log(error);
        return res.status(500).json({message: "Internal server error"});
    }
}

async function loginUser(req, res){
    try {
        const {email, password} = req.body;

        if(!email || !password){
            return res.status(400).json({message: "All fields are required"});
        }

        const user = await userModel.findOne({email});

        if(!user){
            return res.status(400).json({message: "User not found"});
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if(!isPasswordValid){
            return res.status(400).json({message: "Invalid password"});
        }

        const token = jwt.sign(
            {id: user._id,userName:user.userName,email:user.email},
            jwtSecret,
            {expiresIn: "1d"}
        );
        res.cookie("token", token, cookieOptions);

        return res.status(200).json({message: "User logged in successfully", user:{
            id: user._id,
            userName: user.userName,
            email: user.email
        }});
    } catch (error) {
        console.log(error);
        return res.status(500).json({message: "Internal server error"});
    }
}


async function logoutUser(req, res){
    try {
        const token = req.cookies.token;
        if(!token){
            return res.status(400).json({message: "No token found"});
        }
        const blackListToken = await blackListTokenModel.create({token});
        res.clearCookie("token", cookieOptions);
        return res.status(200).json({message: "User logged out successfully"});
    } catch (error) {
        console.log(error);
        return res.status(500).json({message: "Internal server error"});
    }
}

async function getCurrentUser(req, res){
    try {
        // const token = req.cookies.token;
        // if(!token){
        //     return res.status(400).json({message: "No token found"});
        // }
        // const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(req.user.id);
        return res.status(200).json({message: "User found successfully", user:{
            id: user._id,
            userName: user.userName,
            email: user.email
        }});
    } catch (error) {
        console.log(error);
        return res.status(500).json({message: "Internal server error"});
    }
}

async function getProfile(req, res) {
    try {
        const user = await userModel.findById(req.user.id).select("-password");

        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        return res.status(200).json({
            profile: {
                id: user._id,
                userName: user.userName,
                email: user.email,
                age: user.age,
                profession: user.profession,
                profileImage: user.profileImage,
            },
        });
    } catch (error) {
        console.error("Get profile failed:", error);
        return res.status(500).json({ message: "Unable to load your profile." });
    }
}

function getImageMimeType(buffer) {
    if (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ) {
        return "image/png";
    }

    if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) {
        return "image/jpeg";
    }

    if (
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
    ) {
        return "image/webp";
    }

    return null;
}

async function updateProfile(req, res) {
    try {
        const userName =
            typeof req.body.userName === "string" ? req.body.userName.trim() : "";
        const email =
            typeof req.body.email === "string" ? req.body.email.trim() : "";
        const profession =
            typeof req.body.profession === "string"
                ? req.body.profession.trim()
                : "";
        const ageValue =
            typeof req.body.age === "string" ? req.body.age.trim() : "";

        if (!userName || userName.length < 2 || userName.length > 50) {
            return res.status(400).json({
                message: "Name must be between 2 and 50 characters.",
            });
        }

        if (
            !email ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            return res.status(400).json({ message: "Enter a valid email address." });
        }

        if (profession.length > 100) {
            return res.status(400).json({
                message: "Profession must be 100 characters or fewer.",
            });
        }

        let age = null;
        if (ageValue) {
            age = Number(ageValue);
            if (!Number.isInteger(age) || age < 13 || age > 120) {
                return res.status(400).json({
                    message: "Age must be a whole number between 13 and 120.",
                });
            }
        }

        if (req.file) {
            const detectedMimeType = getImageMimeType(req.file.buffer);
            if (!detectedMimeType || detectedMimeType !== req.file.mimetype) {
                return res.status(400).json({
                    message: "Upload a valid PNG, JPEG, or WebP profile image.",
                });
            }
        }

        const duplicateUser = await userModel.findOne({
            _id: { $ne: req.user.id },
            $or: [{ userName }, { email }],
        });

        if (duplicateUser) {
            return res.status(409).json({
                message: "That name or email is already in use.",
            });
        }

        const user = await userModel.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        user.userName = userName;
        user.email = email;
        user.age = age;
        user.profession = profession;

        if (req.file) {
            user.profileImage = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;
        } else if (req.body.removeProfileImage === "true") {
            user.profileImage = "";
        }

        await user.save();

        const token = jwt.sign(
            { id: user._id, userName: user.userName, email: user.email },
            jwtSecret,
            { expiresIn: "1d" },
        );
        res.cookie("token", token, cookieOptions);

        return res.status(200).json({
            message: "Profile updated successfully.",
            profile: {
                id: user._id,
                userName: user.userName,
                email: user.email,
                age: user.age,
                profession: user.profession,
                profileImage: user.profileImage,
            },
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "That name or email is already in use.",
            });
        }

        console.error("Update profile failed:", error);
        return res.status(500).json({ message: "Unable to update your profile." });
    }
}

async function updatePassword(req, res) {
    try {
        const { currentPassword, newPassword } = req.body;

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            !currentPassword ||
            !newPassword
        ) {
            return res.status(400).json({
                message: "Current password and new password are required.",
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                message: "New password must be at least 8 characters.",
            });
        }

        const user = await userModel.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const isCurrentPasswordValid = await bcrypt.compare(
            currentPassword,
            user.password,
        );
        if (!isCurrentPasswordValid) {
            return res.status(400).json({ message: "Current password is incorrect." });
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({
                message: "Choose a new password different from your current password.",
            });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        return res.status(200).json({ message: "Password updated successfully." });
    } catch (error) {
        console.error("Update password failed:", error);
        return res.status(500).json({ message: "Unable to update your password." });
    }
}


module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser,
    getProfile,
    updateProfile,
    updatePassword,
};  