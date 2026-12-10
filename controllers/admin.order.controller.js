
import mongoose from "mongoose";

import Order from "../models/Order.model.js";
import { sendOrderStatusEmail } from "../utils/sendEmail.js";

// Build safe sort object
const buildSortObject = (sort) => {
    const allowedSortFields = [
        "createdAt",
        "totalPrice",
    ];

    if (!sort) {
        return { createdAt: -1 };
    }

    const descending = sort.startsWith("-");
    const field = descending ? sort.slice(1) : sort;

    if (!allowedSortFields.includes(field)) {
        return { createdAt: -1 };
    }

    return {
        [field]: descending ? -1 : 1,
    };
};

// Get all orders (Admin)
export async function getAllOrders(req, res) {
    try {
        const query = req.validated?.query || {};

        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;

        const filter = {};

        if (query.status) {
            filter.status = query.status;
        }

        if (query.paymentStatus) {
            filter.paymentStatus = query.paymentStatus;
        }

        if (query.startDate || query.endDate) {
            filter.createdAt = {};

            if (query.startDate) {
                filter.createdAt.$gte = query.startDate;
            }

            if (query.endDate) {
                const endDate = new Date(query.endDate);
                endDate.setHours(23, 59, 59, 999);

                filter.createdAt.$lte = endDate;
            }
        }

        const [orders, totalOrders] = await Promise.all([
            Order.find(filter)
                .populate("user", "username email")
                .sort(buildSortObject(query.sort))
                .skip(skip)
                .limit(limit),

            Order.countDocuments(filter),
        ]);

        return res.status(200).json({
            message: "Orders retrieved successfully",
            orders,
            pagination: {
                currentPage: page,
                limit,
                totalOrders,
                totalPages: Math.ceil(totalOrders / limit),
            },
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Get order by ID (Admin)
export async function getOrderById(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid order ID",
            });
        }

        const order = await Order.findById(id)
            .populate("user", "username email");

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
        console.error(error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Update order status (Admin)
export async function updateOrderStatus(req, res) {
    try {
        const { id } = req.params;
        const { status } = req.validated?.body || req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid order ID",
            });
        }

        const order = await Order.findById(id)
            .populate("user", "username email");

        if (!order) {
            return res.status(404).json({
                message: "Order not found",
            });
        }

        if (order.status === status) {
            return res.status(200).json({
                message: "Order status is already up to date",
                order,
            });
        }

        order.status = status;

        if (status === "delivered") {
            order.deliveredAt = new Date();
        }

        if (status === "cancelled") {
            order.cancelledAt = new Date();
        }

        await order.save();

        let emailSent = false;

        try {
            if (order.user?.email) {
                await sendOrderStatusEmail({
                    to: order.user.email,
                    customerName: order.user.username,
                    orderId: order._id,
                    status: order.status,
                });

                emailSent = true;
            }
        } catch (emailError) {
            console.error("Order status email failed:", emailError);
        }

        return res.status(200).json({
            message: "Order status updated successfully",
            emailSent,
            order,
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}