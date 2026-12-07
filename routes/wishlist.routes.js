
import { Router } from "express";

import { protect } from "../middlewares/auth.middleware.js";

import {
    getMyWishlist,
    addToWishlist,
    removeFromWishlist,
    clearWishlist,
} from "../controllers/wishlist.controller.js";

import validate from "../middlewares/validate.middleware.js";
import { productIdSchema } from "../validation/wishlist.validation.js";

const router = Router();

// Get current user's wishlist
router.get("/my", protect, getMyWishlist);

// Add product to wishlist
router.post(
    "/add/:productId",
    protect,
    validate(productIdSchema, "params"),
    addToWishlist,
);

// Remove product from wishlist
router.delete(
    "/remove/:productId",
    protect,
    validate(productIdSchema, "params"),
    removeFromWishlist,
);

// Clear current user's wishlist
router.delete("/clear", protect, clearWishlist);

export default router;
