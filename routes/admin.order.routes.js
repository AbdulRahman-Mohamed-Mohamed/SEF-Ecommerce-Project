
import express from "express";

import {
    getAllOrders,
    getOrderById,
    updateOrderStatus,
} from "../controllers/admin.order.controller.js";

import {
    protect,
    adminOnly,
} from "../middlewares/auth.middleware.js";

import validate from "../middlewares/validate.middleware.js";

import {
    adminOrdersQuerySchema,
    updateOrderStatusSchema,
    orderIdSchema,
} from "../validation/order.validation.js";

const router = express.Router();

// Get all orders (Admin)
router.get(
    "/",
    protect,
    adminOnly,
    validate(adminOrdersQuerySchema, "query"),
    getAllOrders,
);

// Get order by ID (Admin)
router.get(
    "/:id",
    protect,
    adminOnly,
    validate(orderIdSchema, "params"),
    getOrderById,
);

// Update order status (Admin)
router.patch(
    "/:id/status",
    protect,
    adminOnly,
    validate(orderIdSchema, "params"),
    validate(updateOrderStatusSchema),
    updateOrderStatus,
);

export default router;