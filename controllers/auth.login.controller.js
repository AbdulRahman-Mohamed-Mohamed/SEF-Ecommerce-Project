import jwt from "jsonwebtoken";
import User from "../models/User.model.js";

// Login
async function login(req, res) {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email }).select("+password");

        if (!user) {
            return res.status(401).json({
                message: "Email or Password is incorrect",
            });
        }

        const isPasswordMatch = await user.comparePassword(password);

        if (!isPasswordMatch || !user.isVerified) {
            return res.status(401).json({
                message: "Email or Password is incorrect",
            });
        }

        const expiresIn = process.env.JWT_EXPIRE || "7d";

        const token = jwt.sign(
            {
                sub: user._id.toString(),
                tokenVersion: user.tokenVersion ?? 0,
            },
            process.env.JWT_SECRET,
            { expiresIn }
        );

        return res.status(200).json({
            message: "Login is successful",
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
            },
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Logout
export async function logout(req, res) {
    try {
        const result = await User.updateOne(
            { _id: req.user._id },
            { $inc: { tokenVersion: 1 } }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        return res.status(200).json({
            message: "Logout successful",
        });
    } catch (error) {
        console.error("Logout Error:", error);
        
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Change Password
export async function changePassword(req, res) {
    try {
        const { currentPassword, newPassword } = req.body;

        const user = await User.findById(req.user._id).select("+password");

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        const isPasswordMatch =
            await user.comparePassword(currentPassword);

        if (!isPasswordMatch) {
            return res.status(401).json({
                message: "Current password is incorrect",
            });
        }

        user.password = newPassword;
        user.tokenVersion = (user.tokenVersion ?? 0) + 1; // Increment tokenVersion to invalidate existing tokens

        await user.save();

        return res.status(200).json({
            message: "Password changed successfully. Please login again.",
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

export default login;
