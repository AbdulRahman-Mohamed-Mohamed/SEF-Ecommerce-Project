import "dotenv/config";

import express from "express";
import connectDB from "./DB/mongoose.js";

import authRoutes from "./routes/auth.routes.js";
import { apiLimiter } from "./middlewares/rateLimiter.middleware.js";

import userRoutes from "./routes/user.routes.js";
import adminUserRoutes from "./routes/admin.user.routes.js";

import cartRoutes from "./routes/cart.routes.js";
import adminCartRoutes from "./routes/admin.cart.routes.js";

import wishlistRoutes from "./routes/wishlist.routes.js";
import adminWishlistRoutes from "./routes/admin.wishlist.routes.js";

import productRoutes from "./routes/product.routes.js";
import adminProductRoutes from "./routes/admin.product.routes.js";

import orderRoutes from "./routes/order.routes.js";
import adminOrderRoutes from "./routes/admin.order.routes.js";

import adminDashboardRoutes from "./routes/admin.dashboard.routes.js";

const app = express();
app.disable("x-powered-by");

const PORT = process.env.PORT || 5000;

// Global API Rate Limiter
app.use("/api", apiLimiter);

// Middlewares
app.use(express.json());

// Home Route
app.get("/", (req, res) => {
    res.json({
        message: "SEF Ecommerce API is running",
    });
});

// Auth Routes
app.use("/api/auth", authRoutes);

// User Routes
app.use("/api/users", userRoutes);

// Admin User Routes
app.use("/api/users", adminUserRoutes);

// Product Routes
app.use("/api/products", productRoutes);

// Admin Product Routes
app.use("/api/products", adminProductRoutes);

// Customer Cart Routes
app.use("/api/carts", cartRoutes);

// Admin Cart Routes
app.use("/api/admin", adminCartRoutes);

//Customers Wishlist Routes
app.use("/api/wishlists", wishlistRoutes);

// Admin Wishlist Routes
app.use("/api/admin", adminWishlistRoutes);

// order Routes
app.use("/api/orders", orderRoutes);

// Admin Order Routes
app.use("/api/admin/orders", adminOrderRoutes);

// Admin Dashboard Routes
app.use("/api/admin", adminDashboardRoutes);

// Start Server
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

void startServer();
