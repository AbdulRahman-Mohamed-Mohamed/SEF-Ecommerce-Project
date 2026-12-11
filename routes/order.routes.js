import express from "express";

import {
    getMyOrders,
    getMyOrderById,
} from "../controllers/order.controller.js";

import { protect } from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";

import {
    myOrdersQuerySchema,
    orderIdSchema,
} from "../validation/order.validation.js";

const router = express.Router();

// Get current user's orders
router.get(
    "/my",
    protect,
    validate(myOrdersQuerySchema, "query"),
    getMyOrders
);

// Get a specific order by ID
router.get(
    "/my/:id",
    protect,
    validate(orderIdSchema, "params"),
    getMyOrderById
);

export default router;
