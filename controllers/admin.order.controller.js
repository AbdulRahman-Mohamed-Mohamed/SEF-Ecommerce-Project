import mongoose from "mongoose";

import Order from "../models/Order.model.js";
import Product from "../models/Product.model.js";
import { sendOrderStatusEmail } from "../utils/sendEmail.js";

const allowedStatusTransitions = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["processing", "cancelled"],
    processing: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: ["returned"],
    cancelled: [],
    returned: [],
};

async function withOrderTransaction(callback) {
    const session = await mongoose.startSession();

    try {
        let result;

        await session.withTransaction(async () => {
            result = await callback(session);
        });

        return result;
    } finally {
        await session.endSession();
    }
}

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

        const result = await withOrderTransaction(async (session) => {
            const order = await Order.findById(id).session(session);

            if (!order) {
                const error = new Error("Order not found");
                error.statusCode = 404;
                throw error;
            }

            if (order.status === status) {
                return {
                    order,
                    statusChanged: false,
                };
            }

            const allowedTransitions = allowedStatusTransitions[order.status];

            if (!allowedTransitions.includes(status)) {
                const error = new Error(
                    `Cannot change order status from ${order.status} to ${status}`,
                );
                error.statusCode = 400;
                throw error;
            }

            // Restore stock when the admin cancels the order

            if (status === "cancelled") {
                for (const item of order.items) {
                    const stockUpdate = await Product.updateOne(
                        { _id: item.product },
                        { $inc: { stock: item.quantity } },
                        { session },
                    );

                    // The product may have been deleted after the order was created.
                    if (stockUpdate.matchedCount === 0) {
                        console.warn(
                            `Cannot restore stock: product ${item.product} no longer exists.`,
                        );
                    }
                }

                order.cancelledAt = new Date();
            }

            // Record delivery time
            if (status === "delivered") {
                order.deliveredAt = new Date();

                // Cash payment is collected upon delivery
                if (
                    order.paymentMethod === "cash" &&
                    order.paymentStatus === "pending"
                ) {
                    order.paymentStatus = "paid";
                    order.paidAt = new Date();
                }
            }

            // Process refund when the order is returned
            if (status === "returned") {
                if (order.paymentStatus !== "paid") {
                    const error = new Error("Only paid orders can be refunded");
                    error.statusCode = 409;
                    throw error;
                }

                order.paymentStatus = "refunded";
                order.refundedAt = new Date();
            }

            order.status = status;

            await order.save({ session });

            return {
                order,
                statusChanged: true,
            };
        });

        const { order, statusChanged } = result;

        let emailSent = false;

        if (statusChanged) {
            const populatedOrder = await order.populate(
                "user",
                "username email",
            );

            if (populatedOrder.user?.email) {
                try {
                    await sendOrderStatusEmail({
                        to: populatedOrder.user.email,
                        customerName: populatedOrder.user.username,
                        orderId: populatedOrder._id,
                        status: populatedOrder.status,
                    });

                    emailSent = true;
                } catch (emailError) {
                    console.error("Order status email failed:", emailError);
                }
            }
        }

        return res.status(200).json({
            message: !statusChanged
                ? "Order status is already up to date"
                : emailSent
                  ? "Order status updated successfully. Email sent successfully."
                  : "Order status updated successfully, but the email could not be sent.",
            emailSent,
            order,
        });
    } catch (error) {
        console.error("Update order status error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Internal Server Error",
        });
    }
}
