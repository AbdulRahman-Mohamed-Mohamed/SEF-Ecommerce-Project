
import { Router } from "express";

import { adminOnly, protect } from "../middlewares/auth.middleware.js";

import {
    getAllWishlists,
    getWishlistStats,
} from "../controllers/admin.wishlist.controller.js";

import validate from "../middlewares/validate.middleware.js";
import { wishlistPaginationSchema } from "../validation/wishlist.validation.js";

const router = Router();

// Get all wishlists with pagination
router.get(
    "/wishlists",
    protect,
    adminOnly,
    validate(wishlistPaginationSchema, "query"),
    getAllWishlists,
);

// Get top 10 most wishlisted products
router.get(
    "/wishlists/stats",
    protect,
    adminOnly,
    getWishlistStats
);

export default router;
