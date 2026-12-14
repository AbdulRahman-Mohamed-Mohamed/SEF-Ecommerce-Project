import { Router } from "express";
import { protect } from "../middlewares/auth.middleware.js";
import {
    createOrder,
    cancelOrder,
    getMyOrders,
    getMyOrderById,
} from "../controllers/order.controller.js";
import validate from "../middlewares/validate.middleware.js";
import {
    createOrderSchema,
    cancelOrderSchema,
    myOrdersQuerySchema,
    orderIdSchema,
} from "../validation/order.validation.js";

const router = Router();

// Create order
router.post("/", protect, validate(createOrderSchema), createOrder);

// Get current user's orders
router.get("/my", protect, validate(myOrdersQuerySchema, "query"), getMyOrders);

// Get a specific order by ID
router.get(
    "/my/:id",
    protect,
    validate(orderIdSchema, "params"),
    getMyOrderById,
);

// Cancel order
router.patch(
    "/my/:id/cancel",
    protect,
    validate(cancelOrderSchema, "params"),
    cancelOrder,
);

export default router;
