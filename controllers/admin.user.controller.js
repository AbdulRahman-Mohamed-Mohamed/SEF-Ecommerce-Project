import mongoose from "mongoose";

import User from "../models/User.model.js";
import Order from "../models/Order.model.js";
import Cart from "../models/Cart.model.js";
import Wishlist from "../models/Wishlist.model.js";
import Product from "../models/Product.model.js";

const DEFAULT_AVATAR = "https://cdn-icons-png.flaticon.com/512/149/149071.png";

// Remove sensitive fields before returning user data
const sanitizeUser = (user) => {
    const userObject = user.toObject();

    delete userObject.password;
    delete userObject.tokenVersion;
    delete userObject.resetPasswordToken;
    delete userObject.resetPasswordExpire;

    return userObject;
};

// Get all users (Admin)
export async function getAllUsers(req, res) {
    try {
        const { page, limit, role } = req.validated.query;

        const skip = (page - 1) * limit;

        const filter = {};

        if (role) {
            filter.role = role;
        }

        const [users, totalUsers] = await Promise.all([
            User.find(filter)
                .select(
                    "-password -tokenVersion -resetPasswordToken -resetPasswordExpire",
                )
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            User.countDocuments(filter),
        ]);

        return res.status(200).json({
            message: "Users retrieved successfully",
            users,
            pagination: {
                currentPage: page,
                limit,
                totalUsers,
                totalPages: Math.ceil(totalUsers / limit),
            },
        });
    } catch (error) {
        console.error("Get all users error:", error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Get user by ID (Admin)
export async function getUserById(req, res) {
    try {
        const { id } = req.params;

        const user = await User.findById(id).select(
            "-password -tokenVersion -resetPasswordToken -resetPasswordExpire",
        );

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        return res.status(200).json({
            message: "User retrieved successfully",
            user,
        });
    } catch (error) {
        console.error("Get user by ID error:", error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Create user (Admin)
export async function createUser(req, res) {
    try {
        const { username, email, password, phone, avatar, role, addresses } =
            req.body;

        const user = new User({
            username,
            email,
            password,
            phone,
            avatar: avatar || DEFAULT_AVATAR,
            role,
            addresses,
            isVerified: true,
        });

        await user.save();

        return res.status(201).json({
            message: "User created successfully",
            user: sanitizeUser(user),
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "A user with this email already exists",
            });
        }

        console.error("Create user error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid user data",
                errors: error.message,
            });
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Update user (Admin)
export async function updateUser(req, res) {
    try {
        const { id } = req.params;
        const updates = req.body;

        if (updates.avatar === "") {
            updates.avatar = DEFAULT_AVATAR;
        }

        const user = await User.findById(id);

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        // Prevent an admin from changing their own role
        if (
            user._id.equals(req.user._id) &&
            updates.role &&
            updates.role !== user.role
        ) {
            return res.status(400).json({
                message: "You cannot change your own admin role",
            });
        }

        // Prevent removing the last admin
        if (user.role === "admin" && updates.role === "customer") {
            const adminCount = await User.countDocuments({
                role: "admin",
            });

            if (adminCount <= 1) {
                return res.status(409).json({
                    message: "Cannot demote the last admin",
                });
            }
        }

        Object.assign(user, updates);

        await user.save();

        return res.status(200).json({
            message: "User updated successfully",
            user: sanitizeUser(user),
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "A user with this email already exists",
            });
        }

        console.error("Update user error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid user data",
                errors: error.message,
            });
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Delete user (Admin)
export async function deleteUser(req, res) {
    let session;

    try {
        const { id } = req.params;

        if (id === req.user._id.toString()) {
            return res.status(400).json({
                message: "You cannot delete your own account",
            });
        }

        session = await mongoose.startSession();

        await session.withTransaction(async () => {
            const user = await User.findById(id).session(session);

            if (!user) {
                const error = new Error("User not found");
                error.statusCode = 404;
                throw error;
            }

            // Prevent deleting the last admin
            if (user.role === "admin") {
                const adminCount = await User.countDocuments({
                    role: "admin",
                }).session(session);

                if (adminCount <= 1) {
                    const error = new Error("Cannot delete the last admin");
                    error.statusCode = 409;
                    throw error;
                }
            }

            // Preserve order history
            const hasOrders = await Order.exists({
                user: id,
            }).session(session);

            if (hasOrders) {
                const error = new Error(
                    "Cannot delete a user who has order history",
                );
                error.statusCode = 409;
                throw error;
            }

            // Restore stock reserved by the user's cart
            const cart = await Cart.findOne({ user: id }).session(session);

            if (cart) {
                for (const item of cart.items) {
                    await Product.updateOne(
                        { _id: item.product },
                        { $inc: { stock: item.quantity } },
                        { session },
                    );
                }
            }

            // Delete user and related data
            await User.deleteOne({ _id: id }).session(session);

            await Cart.deleteOne({ user: id }).session(session);

            await Wishlist.deleteOne({ user: id }).session(session);
        });

        return res.status(200).json({
            message: "User deleted successfully",
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message,
            });
        }

        console.error("Delete user error:", error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    } finally {
        if (session) {
            await session.endSession();
        }
    }
}
