import { protect } from "../middlewares/auth.middleware.js";
import {
  getMyWishlist,
  addToWishlist,
  removeFromWishlist,
  clearWishlist,
} from "../controllers/wishlist.controller.js";
import { Router } from "express";

const router = Router();

// get Wishlist
router.get("/my", protect, getMyWishlist);

// post add to wishlist
router.post("/add/:productId", protect, addToWishlist);

// delete from wishlist
router.delete("/remove/:productId", protect, removeFromWishlist);

// clear Wishlist
router.delete("/clear", protect, clearWishlist);

export default router;
