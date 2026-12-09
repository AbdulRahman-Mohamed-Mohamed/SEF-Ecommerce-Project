import express from "express";

import {
    getProfile,
    updateProfile,
} from "../controllers/user.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";

import {
    updateProfileSchema,
} from "../validation/user.validation.js";

const router = express.Router();

// Get current user profile
router.get(
    "/me",
    protect,
    getProfile
);

// Update current user profile
router.patch(
    "/me",
    protect,
    validate(updateProfileSchema),
    updateProfile
);

export default router;
