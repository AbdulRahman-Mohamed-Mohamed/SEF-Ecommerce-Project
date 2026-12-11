import Order from "../models/Order.model.js";

// Get current user's orders
export const getMyOrders = async (req, res) => {
    try {
        const userId = req.user._id;
        const { page, limit, status } = req.validated.query;

        const filter = { user: userId };

        if (status) {
            filter.status = status;
        }

        const orders = await Order.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const totalOrders = await Order.countDocuments(filter);

        return res.status(200).json({
            message: "Orders retrieved successfully",
            orders,
            pagination: {
                page,
                limit,
                totalOrders,
                totalPages: Math.ceil(totalOrders / limit),
            },
        });
    } catch (error) {
        console.error("Get my orders error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
};

// Get a specific order belonging to the current user
export const getMyOrderById = async (req, res) => {
    try {
        const userId = req.user._id;
        const orderId = req.params.id;

        const order = await Order.findOne({
            _id: orderId,
            user: userId,
        });

        if (!order) {
            return res.status(404).json({
                message: "Order not found",
            });
        }

        return res.status(200).json({
            message: "Order retrieved successfully",
            order,
        });
    } catch (error) {
        console.error("Get my order error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
};
