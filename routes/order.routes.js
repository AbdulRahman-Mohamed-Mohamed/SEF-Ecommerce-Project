import { Router } from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { createOrder, cancelOrder } from "../controllers/order.controller.js";
import validate from "../middlewares/validate.middleware.js";
import {
    createOrderSchema,
    cancelOrderSchema,
} from "../validation/order.validation.js";

const router = Router();

// Create order
router.post("/", protect, validate(createOrderSchema), createOrder);

// Cancel order
router.patch(
    "/my/:id/cancel",
    protect,
    validate(cancelOrderSchema, "params"),
    cancelOrder,
);

export default router;
