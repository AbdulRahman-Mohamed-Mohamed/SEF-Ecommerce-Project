import Product from "../models/Product.model.js";
import Order from "../models/Order.model.js";
import Cart from "../models/Cart.model.js";
import mongoose from "mongoose";

// create order function
export const createOrder = async (req, res) => {
  let session;
  try {
    const { shippingAddress, customerNote } = req.body;
    const userId = req.user._id;
    session = await mongoose.startSession();
    session.startTransaction();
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
    for (const item of cart.items) {
      const product = await Product.findById(item.product).session(session);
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
      if (!product.images?.[0]?.url) {
        const error = new Error("Product Image Is Not Available");
        error.statusCode = 400;
        throw error;
      }
      if (item.quantity > product.stock) {
        const error = new Error("Insufficient stock");
        error.statusCode = 400;
        throw error;
      }
      const price = product.discountPrice ?? product.price;
      orderItems.push({
        product: product._id,
        name: product.name,
        price,
        quantity: item.quantity,
        image: product.images[0].url,
      });
    }
    const subTotal = orderItems.reduce((sum, item) => {
      return sum + item.price * item.quantity;
    }, 0);
    let discount = 0;
    if (cart.coupon) {
      if (cart.coupon.discountType === "percentage") {
        discount = (subTotal * cart.coupon.discountValue) / 100;
      } else {
        discount = Math.min(subTotal, cart.coupon.discountValue);
      }
    }
    discount = Math.round(discount * 100) / 100;
    let shippingFee;
    if (subTotal >= 1000) {
      shippingFee = 0;
    } else {
      shippingFee = 50;
    }
    const tax = Math.round(subTotal * 0.14 * 100) / 100;
    const totalPrice = subTotal + shippingFee + tax - discount;

    for (const item of cart.items) {
      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: item.product,
          isActive: true,
          stock: { $gte: item.quantity },
        },
        {
          $inc: { stock: -item.quantity },
        },
        {
          new: true,
          session,
        },
      );

      if (!updatedProduct) {
        const error = new Error("Product unavailable or insufficient stock");
        error.statusCode = 409;
        throw error;
      }
    }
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
    await session.commitTransaction();
    return res.status(201).json({
      message: "Order created successfully",
      order,
    });
  } catch (error) {
    console.error("Create order error:", error);

    if (session?.inTransaction()) {
      await session.abortTransaction();
    }

    return res.status(error.statusCode || 500).json({
      message: error.statusCode ? error.message : "Internal Server Error",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// cancel order function
export const cancelOrder = async (req, res) => {
  let session;
  try {
    const orderId = req.params.id;
    const userId = req.user._id;

    session = await mongoose.startSession();
    session.startTransaction();

    const order = await Order.findOne({
      _id: orderId,
      user: userId,
    }).session(session);
    if (!order) {
      const error = new Error("Order Not Found");
      error.statusCode = 404;
      throw error;
    }
    if (!["pending", "confirmed"].includes(order.status)) {
      const error = new Error("Order Cannot Be Cancelled");
      error.statusCode = 400;
      throw error;
    }
    order.status = "cancelled";
    order.cancelledAt = new Date();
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
      if (!updatedProduct) {
        const error = new Error("Product Not Found");
        error.statusCode = 404;
        throw error;
      }
    }
    await order.save({ session });
    await session.commitTransaction();
    return res.status(200).json({
      message: "Order cancelled successfully",
      order,
    });
  } catch (error) {
    console.error("Cancel order error:", error);

    if (session?.inTransaction()) {
      await session.abortTransaction();
    }

    return res.status(error.statusCode || 500).json({
      message: error.statusCode ? error.message : "Internal Server Error",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};
