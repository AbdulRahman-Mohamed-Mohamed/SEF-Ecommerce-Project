import User from "../models/User.model.js";

// Get current user profile
export async function getProfile(req, res) {
    try {
        const user = await User.findById(req.user._id)
            .select("-password -tokenVersion -resetPasswordToken -resetPasswordExpire");

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        return res.status(200).json({
            message: "Profile retrieved successfully",
            user,
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Update current user profile
export async function updateProfile(req, res) {
    try {
        const allowedFields = [
            "username",
            "phone",
            "avatar",
            "addresses",
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        if (updates.avatar === "") {
            updates.avatar =
                "https://cdn-icons-png.flaticon.com/512/149/149071.png";
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No valid fields provided for update",
            });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            {
                new: true,
                runValidators: true,
            }
        ).select("-password -tokenVersion -resetPasswordToken -resetPasswordExpire");

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        return res.status(200).json({
            message: "Profile updated successfully",
            user,
        });
    } catch (error) {
        console.error(error);

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid profile data",
                errors: error.message,
            });
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
