import { adminOnly, protect } from "../middlewares/auth.middleware.js";
import {
  getAllWishlist,
  getWishlistStats,
} from "../controllers/admin.wishlist.controller.js";
import { Router } from "express";

const router = Router();

// get getAllWishlist
router.get("/wishlists", protect, adminOnly, getAllWishlist);

// get getWishlistStats
router.get("/wishlists/stats", protect, adminOnly, getWishlistStats);

export default router;
