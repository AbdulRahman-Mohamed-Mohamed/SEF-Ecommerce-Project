import mongoose from "mongoose";

import Order from "../models/Order.model.js";
import { sendOrderStatusEmail } from "../utils/sendEmail.js";

// Get all orders (Admin)
export async function getAllOrders(req, res) {
    try {
        const query = req.validated?.query || {};

        const page = query.page;
        const limit = query.limit;
        const skip = (page - 1) * limit;

        const filter = {};

        if (query.status) {
            filter.status = query.status;
        }

        if (query.paymentMethod) {
            filter.paymentMethod = query.paymentMethod;
        }

        if (query.startDate || query.endDate) {
            filter.createdAt = {};

            if (query.startDate) {
                filter.createdAt.$gte = query.startDate;
            }

            if (query.endDate) {
                filter.createdAt.$lte = query.endDate;
            }
        }

        const sortOrder = query.sort === "oldest" ? 1 : -1;

        const [orders, totalOrders] = await Promise.all([
            Order.find(filter)
                .populate("user", "username email")
                .sort({ createdAt: sortOrder })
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
        console.error("Get all orders error:", error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Get order by ID (Admin)
export async function getOrderById(req, res) {
    try {
        const { id } = req.params;

        const order = await Order.findById(id).populate(
            "user",
            "username email",
        );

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

        const order = await Order.findById(id).populate(
            "user",
            "username email",
        );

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

        if (order.user?.email) {
            try {
                await sendOrderStatusEmail({
                    to: order.user.email,
                    customerName: order.user.username,
                    orderId: order._id,
                    status: order.status,
                });

                emailSent = true;
            } catch (emailError) {
                console.error("Order status email failed:", emailError);
            }
        }

        return res.status(200).json({
            message: emailSent
                ? "Order status updated successfully. Email sent successfully."
                : "Order status updated successfully, but the email could not be sent.",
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
