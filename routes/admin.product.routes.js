import express from "express";

import {
    createProduct,
    updateProduct,
    deleteProduct,
} from "../controllers/admin.product.controller.js";

import { protect, adminOnly } from "../middlewares/auth.middleware.js";
import uploadImages from "../middlewares/upload.middleware.js";
import validate from "../middlewares/validate.middleware.js";

import {
    createProductSchema,
    updateProductSchema,
    productIdParamsSchema,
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

// Update product - Admin only
router.put(
    "/update/:id",
    protect,
    adminOnly,
    validate(productIdParamsSchema, "params"),
    uploadImages,
    validate(updateProductSchema),
    updateProduct,
);

// Delete product - Admin only
router.delete(
    "/:id",
    protect,
    adminOnly,
    validate(productIdParamsSchema, "params"),
    deleteProduct
);

export default router;
