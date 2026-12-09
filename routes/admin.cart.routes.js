import express from "express";

import { getAllCarts } from "../controllers/admin.cart.controller.js";

import {
    protect,
    adminOnly,
} from "../middlewares/auth.middleware.js";

const router = express.Router();

// Get all carts 
router.get(
    "/carts",
    protect,
    adminOnly,
    getAllCarts
);

export default router;
