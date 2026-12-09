import express from "express";

import {
    getCart,
    addToCart,
    updateCartItem,
    removeFromCart,
    applyCoupon,
    removeCoupon,
    clearCart,
} from "../controllers/cart.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";

import {
    addToCartSchema,
    updateCartItemSchema,
    applyCouponSchema,
    removeCartItemSchema,
} from "../validation/cart.validation.js";

const router = express.Router();

// Get user's cart
router.get("/", protect, getCart);

// Add product to cart
router.post(
    "/items",
    protect,
    validate(addToCartSchema),
    addToCart
);

// Update cart item quantity
router.patch(
    "/items",
    protect,
    validate(updateCartItemSchema),
    updateCartItem
);

// Remove product from cart
router.delete(
    "/items/:productId",
    protect,
    validate(removeCartItemSchema, "params"),
    removeFromCart
);

// Apply coupon
router.post(
    "/coupon",
    protect,
    validate(applyCouponSchema),
    applyCoupon
);

// Remove coupon
router.delete("/coupon", protect, removeCoupon);

// Clear cart
router.delete("/clear", protect, clearCart);

export default router;
