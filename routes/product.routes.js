import express from "express";

import {
    createProduct,
    getProductById,
    updateProduct,
    deleteProduct,
} from "../controllers/product.controller.js";

import uploadImages from "../middlewares/upload.middleware.js";

import { protect, adminOnly } from "../middlewares/auth.middleware.js";

import validate from "../middlewares/validate.middleware.js";

import {
    createProductSchema,
    updateProductSchema,
} from "../validation/product.validation.js";

const router = express.Router();

// Create product - Admin only
router.post(
    "/",
    protect,
    adminOnly,
    uploadImages,
    validate(createProductSchema),
    createProduct,
);

// Get product by ID - Public
router.get("/:id", getProductById);

// Update product - Admin only
router.put(
    "/update/:id",
    protect,
    adminOnly,
    uploadImages,
    validate(updateProductSchema),
    updateProduct,
);

// Delete product - Admin only
router.delete("/:id", protect, adminOnly, deleteProduct);

export default router;
