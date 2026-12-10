
import { Router } from "express";

import {
    getAllProducts,
    searchProducts,
    addProductReview,
    deleteProductReview,
    getProductReviews,
} from "../controllers/product.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";

import {
    productQuerySchema,
    productSearchSchema,
    addProductReviewSchema,
} from "../validation/product.validation.js";

const router = Router();

// Get all active products
router.get(
    "/",
    validate(productQuerySchema, "query"),
    getAllProducts,
);

// Search products
router.get(
    "/search",
    validate(productSearchSchema, "query"),
    searchProducts,
);

// Add a product review
router.post(
    "/:id/reviews",
    protect,
    validate(addProductReviewSchema),
    addProductReview,
);

// Delete a product review
router.delete(
    "/:id/reviews/:rid",
    protect,
    deleteProductReview,
);

// Get all product reviews
router.get(
    "/:id/reviews",
    getProductReviews,
);

export default router;
