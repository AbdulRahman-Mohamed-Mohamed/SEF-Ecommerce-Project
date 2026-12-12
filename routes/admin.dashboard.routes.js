import { Router } from "express";

import { protect, adminOnly } from "../middlewares/auth.middleware.js";

import { getDashboardStats } from "../controllers/admin.dashboard.controller.js";

const router = Router();

// Get admin dashboard statistics
router.get(
    "/dashboard",
    protect,
    adminOnly,
    getDashboardStats
);

export default router;
