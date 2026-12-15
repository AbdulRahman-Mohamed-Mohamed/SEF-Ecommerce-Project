import express from "express";

import {
    createUser,
    getAllUsers,
    getUserById,
    updateUser,
    deleteUser,
} from "../controllers/admin.user.controller.js";

import { protect, adminOnly } from "../middlewares/auth.middleware.js";

import validate from "../middlewares/validate.middleware.js";

import {
    adminCreateUserSchema,
    adminUpdateUserSchema,
    adminUsersQuerySchema,
    userIdSchema,
} from "../validation/user.validation.js";

const router = express.Router();

// Create user (Admin)
router.post(
    "/add",
    protect,
    adminOnly,
    validate(adminCreateUserSchema),
    createUser,
);

// Get all users (Admin)
router.get(
    "/all",
    protect,
    adminOnly,
    validate(adminUsersQuerySchema, "query"),
    getAllUsers,
);

// Get user by ID (Admin)
router.get(
    "/:id",
    protect,
    adminOnly,
    validate(userIdSchema, "params"),
    getUserById,
);

// Update user (Admin)
router.patch(
    "/:id",
    protect,
    adminOnly,
    validate(userIdSchema, "params"),
    validate(adminUpdateUserSchema),
    updateUser,
);

// Delete user (Admin)
router.delete(
    "/:id",
    protect,
    adminOnly,
    validate(userIdSchema, "params"),
    deleteUser,
);

export default router;
