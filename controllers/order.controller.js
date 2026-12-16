import {
    sendOrderConfirmationEmail,
    sendOrderStatusEmail,
} from "../utils/sendEmail.js";

import Product from "../models/Product.model.js";
import Order from "../models/Order.model.js";
import Cart from "../models/Cart.model.js";
import mongoose from "mongoose";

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

// create order function
export const createOrder = async (req, res) => {
    try {
        const { shippingAddress, customerNote } = req.body;
        const userId = req.user._id;

        const order = await withOrderTransaction(async (session) => {
            const cart = await Cart.findOne({ user: userId }).session(session);

            if (!cart) {
                const error = new Error("Cart Not Found");
                error.statusCode = 404;
                throw error;
            }

            if (cart.items.length === 0) {
                const error = new Error("Cart Is Empty");
                error.statusCode = 400;
                throw error;
            }

            const orderItems = [];

            const productIds = cart.items.map((item) => item.product);

            const products = await Product.find({
                _id: { $in: productIds },
            }).session(session);

            const productsMap = new Map(
                products.map((product) => [product._id.toString(), product]),
            );

            for (const item of cart.items) {
                const product = productsMap.get(item.product.toString());

                if (!product) {
                    const error = new Error("Product Is Not Found");
                    error.statusCode = 404;
                    throw error;
                }

                if (!product.isActive) {
                    const error = new Error("Product Is Not Available");
                    error.statusCode = 404;
                    throw error;
                }

                orderItems.push({
                    product: product._id,
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity,
                    image: item.image,
                });
            }

            const subTotal = cart.subtotal;
            const discount = cart.discountAmount;
            const shippingFee = subTotal >= 1000 ? 0 : 50;
            const tax = Math.round(subTotal * 0.14 * 100) / 100;
            const totalPrice = subTotal + shippingFee + tax - discount;

            const order = new Order({
                user: userId,
                items: orderItems,
                shippingAddress,
                paymentMethod: "cash",
                subtotal: subTotal,
                shippingFee,
                tax,
                discount,
                totalPrice,
                customerNote,
            });

            await order.save({ session });

            cart.items = [];
            cart.coupon = null;

            await cart.save({ session });

            return order;
        });

        let emailSent = false;

        try {
            await sendOrderConfirmationEmail({
                to: req.user.email,
                customerName: req.user.username,
                order,
            });

            emailSent = true;
        } catch (emailError) {
            console.error("Order confirmation email failed:", emailError);
        }

        return res.status(201).json({
            message: emailSent
                ? "Order created successfully. Confirmation email sent."
                : "Order created successfully, but the confirmation email could not be sent.",
            emailSent,
            order,
        });
    } catch (error) {
        console.error("Create order error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Internal Server Error",
        });
    }
};

// cancel order function
export const cancelOrder = async (req, res) => {
    try {
        const orderId = req.params.id;
        const userId = req.user._id;

        const order = await withOrderTransaction(async (session) => {
            const order = await Order.findOneAndUpdate(
                {
                    _id: orderId,
                    user: userId,
                    status: { $in: ["pending", "confirmed"] },
                },
                {
                    $set: {
                        status: "cancelled",
                        cancelledAt: new Date(),
                    },
                },
                {
                    returnDocument: "after",
                    session,
                },
            );

            if (!order) {
                const existingOrder = await Order.findOne({
                    _id: orderId,
                    user: userId,
                })
                    .select("status")
                    .session(session);

                if (!existingOrder) {
                    const error = new Error("Order Not Found");
                    error.statusCode = 404;
                    throw error;
                }

                const error = new Error("Order Cannot Be Cancelled");
                error.statusCode = 400;
                throw error;
            }

            for (const item of order.items) {
                const updatedProduct = await Product.findOneAndUpdate(
                    {
                        _id: item.product,
                    },
                    {
                        $inc: {
                            stock: item.quantity,
                        },
                    },
                    {
                        session,
                    },
                );

                // The product may have been deleted after the order was created.
                // There is no stock document to restore in that case.
                if (!updatedProduct) {
                    console.warn(
                        `Cannot restore stock: product ${item.product} no longer exists.`,
                    );
                }
            }

            return order;
        });

        if (!order) {
            const error = new Error("Order cancellation failed");
            error.statusCode = 500;
            throw error;
        }

        let emailSent = false;

        try {
            await sendOrderStatusEmail({
                to: req.user.email,
                customerName: req.user.username,
                orderId: order._id,
                status: order.status,
            });

            emailSent = true;
        } catch (emailError) {
            console.error("Order cancellation email failed:", emailError);
        }

        return res.status(200).json({
            message: emailSent
                ? "Order cancelled successfully. Email sent successfully."
                : "Order cancelled successfully, but the email could not be sent.",
            emailSent,
            order,
        });
    } catch (error) {
        console.error("Cancel order error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Internal Server Error",
        });
    }
};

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
