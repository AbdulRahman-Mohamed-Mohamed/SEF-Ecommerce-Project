import express from "express";

import { getAllCarts } from "../controllers/admin.cart.controller.js";

import {
    protect,
    adminOnly,
} from "../middlewares/auth.middleware.js";

import validate from "../middlewares/validate.middleware.js";
import { adminCartsPaginationSchema } from "../validation/cart.validation.js";

const router = express.Router();

// Get all carts 
router.get(
    "/carts",
    protect,
    adminOnly,
    validate(adminCartsPaginationSchema, "query"),
    getAllCarts
);

export default router;
