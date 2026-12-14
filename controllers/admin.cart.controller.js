import Cart from "../models/Cart.model.js";

// Get all active carts (Admin)
export async function getAllCarts(req, res) {
    try {
        const { page, limit } = req.validated.query;

        const filter = {
            "items.0": { $exists: true },
        };

        const [carts, totalCarts] = await Promise.all([
            Cart.find(filter)
                .populate("user", "username email")
                .populate("items.product", "name images price")
                .select("user items coupon createdAt updatedAt")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),

            Cart.countDocuments(filter),
        ]);

        return res.status(200).json({
            message: "Carts retrieved successfully",
            carts,
            pagination: {
                totalCarts,
                currentPage: page,
                limit,
                totalPages: Math.ceil(totalCarts / limit),
            },
        });
    } catch (error) {
        console.error("Get all carts error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
