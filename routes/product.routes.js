import express from "express";

import {
    getAllProducts,
    searchProducts,
    getProductById,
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
    productIdParamsSchema,
    productReviewParamsSchema,
} from "../validation/product.validation.js";

const router = express.Router();

// Get all active products
router.get("/", validate(productQuerySchema, "query"), getAllProducts);

// Search products
router.get("/search", validate(productSearchSchema, "query"), searchProducts);

// Get product by ID - Public
router.get("/:id", validate(productIdParamsSchema, "params"), getProductById);

// Add a product review
router.post(
    "/:id/reviews",
    protect,
    validate(productIdParamsSchema, "params"),
    validate(addProductReviewSchema),
    addProductReview,
);

// Delete a product review
router.delete(
    "/:id/reviews/:rid",
    protect,
    validate(productReviewParamsSchema, "params"),
    deleteProductReview,
);

// Get all product reviews
router.get(
    "/:id/reviews",
    validate(productIdParamsSchema, "params"),
    getProductReviews,
);

export default router;
