
import Cart from "../models/Cart.model.js";

// Get all active carts (Admin)
export async function getAllCarts(req, res) {
    try {
        const carts = await Cart.find({
            "items.0": { $exists: true },
        })
            .populate("user", "username email")
            .select("user items coupon createdAt updatedAt")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Carts retrieved successfully",
            count: carts.length,
            carts,
        });
    } catch (error) {
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
