import mongoose from "mongoose";
import Cart from "../models/Cart.model.js";
import Product from "../models/Product.model.js";

// Create a custom error with an HTTP status code
function createHttpError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

// Execute multiple database operations in one transaction
async function withCartTransaction(callback) {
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

// Find the user's cart or create it if it does not exist
async function findOrCreateCart(userId) {
    try {
        return await Cart.findOneAndUpdate(
            { user: userId },
            {
                $setOnInsert: {
                    user: userId,
                    items: [],
                    coupon: null,
                },
            },
            {
                returnDocument: "after",
                upsert: true,
                setDefaultsOnInsert: true,
            },
        );
    } catch (error) {
        // Another request may have created the cart simultaneously
        if (error.code !== 11000) {
            throw error;
        }

        const cart = await Cart.findOne({ user: userId });

        if (!cart) {
            throw error;
        }

        return cart;
    }
}

const staticCouponObjects = {
    SAVE10: {
        discountType: "percentage",
        discountValue: 10,
    },
    SAVE20: {
        discountType: "percentage",
        discountValue: 20,
    },
    SAVE50: {
        discountType: "percentage",
        discountValue: 50,
    },
    SAVE80: {
        discountType: "percentage",
        discountValue: 80,
    },
    OFF50: {
        discountType: "fixed",
        discountValue: 50,
    },
};

// Get logged-in user's cart
export async function getCart(req, res) {
    try {
        const cart = await findOrCreateCart(req.user._id);

        const existingProducts = await Product.find({
            _id: {
                $in: cart.items.map((item) => item.product),
            },
        })
            .select("_id")
            .lean();

        const existingProductIds = new Set(
            existingProducts.map((product) => product._id.toString()),
        );

        const originalItemCount = cart.items.length;

        cart.items = cart.items.filter((item) =>
            existingProductIds.has(item.product.toString()),
        );

        if (cart.items.length !== originalItemCount) {
            if (cart.items.length === 0) {
                cart.coupon = null;
            }

            await cart.save();
        }

        return res.status(200).json({
            message: "Cart retrieved successfully",
            cart,
        });
    } catch (error) {
        console.error("Get cart error:", error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Add product to cart
export async function addToCart(req, res) {
    try {
        const { productId, quantity = 1 } = req.body;
        const userId = req.user._id;

        // Ensure the user's cart exists before starting the transaction
        await findOrCreateCart(userId);

        const cart = await withCartTransaction(async (session) => {
            // 1. Find the user's cart inside the transaction
            const cart = await Cart.findOne({ user: userId }).session(session);

            if (!cart) {
                throw createHttpError(404, "Cart not found");
            }

            // 2. Find an active product
            const product = await Product.findOne({
                _id: productId,
                isActive: true,
            }).session(session);

            if (!product) {
                throw createHttpError(404, "Product not found or inactive");
            }

            // 3. Deduct stock only if enough stock is available
            const stockUpdate = await Product.updateOne(
                {
                    _id: productId,
                    isActive: true,
                    stock: { $gte: quantity },
                },
                {
                    $inc: { stock: -quantity },
                },
                { session },
            );

            if (stockUpdate.matchedCount === 0) {
                throw createHttpError(400, "Insufficient product stock");
            }

            // 4. Prepare the cart item
            const cartItem = {
                product: product._id,
                name: product.name,
                image: product.images[0].url,
                price:
                    product.discountPrice > 0
                        ? product.discountPrice
                        : product.price,
                quantity,
            };

            // 5. Check if the product already exists in the cart
            const existingItem = cart.items.find((item) =>
                item.product.equals(product._id),
            );

            if (existingItem) {
                existingItem.quantity += quantity;
            } else {
                cart.items.push(cartItem);
            }

            // 6. Save the cart inside the same transaction
            await cart.save({ session });

            return cart;
        });

        return res.status(200).json({
            message: "Product added to cart successfully",
            cart,
        });
    } catch (error) {
        console.error("Add to cart error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Internal Server Error",
        });
    }
}

// Update cart item quantity
export async function updateCartItem(req, res) {
    try {
        const { productId, quantity } = req.body;
        const userId = req.user._id;

        const cart = await withCartTransaction(async (session) => {
            // 1. Find the user's cart
            const cart = await Cart.findOne({ user: userId }).session(session);

            if (!cart) {
                throw createHttpError(404, "Cart not found");
            }

            // 2. Find the product inside the cart
            const cartItem = cart.items.find(
                (item) => item.product.toString() === productId.toLowerCase(),
            );

            if (!cartItem) {
                throw createHttpError(404, "Product not found in cart");
            }

            // 3. Find the product in the database
            const product = await Product.findById(productId).session(session);

            if (!product) {
                throw createHttpError(404, "Product not found");
            }

            // 4. Calculate the quantity difference
            const stockDifference = quantity - cartItem.quantity;

            // 5. Adjust stock only if the quantity changed
            if (stockDifference !== 0) {
                if (stockDifference > 0 && !product.isActive) {
                    throw createHttpError(404, "Product is inactive");
                }

                const stockUpdate = await Product.updateOne(
                    {
                        _id: productId,
                        ...(stockDifference > 0
                            ? {
                                isActive: true,
                                stock: { $gte: stockDifference },
                            }
                            : {}),
                    },
                    {
                        $inc: { stock: -stockDifference },
                    },
                    { session },
                );

                if (stockUpdate.matchedCount === 0) {
                    throw createHttpError(
                        stockDifference > 0 ? 400 : 404,
                        stockDifference > 0
                            ? "Insufficient product stock"
                            : "Product not found",
                    );
                }
            }

            // 6. Update the cart item quantity
            cartItem.quantity = quantity;

            // 7. Save the cart inside the same transaction
            await cart.save({ session });

            return cart;
        });

        return res.status(200).json({
            message: "Cart item updated successfully",
            cart,
        });
    } catch (error) {
        console.error("Update cart item error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Internal Server Error",
        });
    }
}

// Remove product from cart
export async function removeFromCart(req, res) {
    try {
        const productId = req.params.productId;
        const userId = req.user._id;

        const cart = await withCartTransaction(async (session) => {
            // 1. Find the user's cart
            const cart = await Cart.findOne({ user: userId }).session(session);

            if (!cart) {
                throw createHttpError(404, "Cart not found");
            }

            // 2. Find the product inside the cart
            const itemIndex = cart.items.findIndex(
                (item) => item.product.toString() === productId.toLowerCase(),
            );

            if (itemIndex === -1) {
                throw createHttpError(404, "Product not found in cart");
            }

            // 3. Get the reserved quantity
            const removedQuantity = cart.items[itemIndex].quantity;

            // 4. Restore the quantity to product stock
            await Product.updateOne(
                { _id: productId },
                { $inc: { stock: removedQuantity } },
                { session },
            );

            // 5. Remove the item from the cart
            cart.items.splice(itemIndex, 1);
            if (cart.items.length === 0) {
                cart.coupon = null;
            }

            // 6. Save the cart inside the same transaction
            await cart.save({ session });

            return cart;
        });

        return res.status(200).json({
            message: "Product removed from cart successfully",
            cart,
        });
    } catch (error) {
        console.error("Remove cart item error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Internal Server Error",
        });
    }
}

// Apply coupon to cart
export async function applyCoupon(req, res) {
    try {
        // 1. Get and normalize coupon code
        const code = req.body.code.trim();

        // 2. Find coupon only if it is an actual own property
        const coupon = Object.hasOwn(staticCouponObjects, code)
            ? staticCouponObjects[code]
            : null;

        if (!coupon) {
            return res.status(400).json({
                message: "Invalid coupon code",
            });
        }

        // 3. Find user's cart
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found",
            });
        }

        // 4. Check if cart has items
        if (cart.items.length === 0) {
            cart.coupon = null;

            return res.status(400).json({
                message: "Cannot apply coupon to an empty cart",
            });
        }

        // 5. Apply coupon
        cart.coupon = {
            code,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
        };

        // 6. Save cart
        await cart.save();

        // 7. Return updated cart
        return res.status(200).json({
            message: "Coupon applied successfully",
            cart,
        });
    } catch {
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Remove coupon from cart
export async function removeCoupon(req, res) {
    try {
        // 1. Find user's cart
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found",
            });
        }

        // 2. Check if cart has a coupon
        if (!cart.coupon) {
            return res.status(400).json({
                message: "No coupon applied to cart",
            });
        }

        // 3. Remove coupon
        cart.coupon = null;

        // 4. Save cart
        await cart.save();

        return res.status(200).json({
            message: "Coupon removed successfully",
            cart,
        });
    } catch {
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Clear all items from cart
export async function clearCart(req, res) {
    try {
        const userId = req.user._id;

        const cart = await withCartTransaction(async (session) => {
            // 1. Find the user's cart
            const cart = await Cart.findOne({ user: userId }).session(session);

            if (!cart) {
                throw createHttpError(404, "Cart not found");
            }

            // 2. Restore stock for every cart item
            for (const item of cart.items) {
                await Product.updateOne(
                    { _id: item.product },
                    { $inc: { stock: item.quantity } },
                    { session },
                );
            }

            // 3. Clear all cart items
            cart.items = [];

            // 4. Remove the applied coupon
            cart.coupon = null;

            // 5. Save the cart inside the same transaction
            await cart.save({ session });

            return cart;
        });

        return res.status(200).json({
            message: "Cart cleared successfully",
            cart,
        });
    } catch (error) {
        console.error("Clear cart error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Internal Server Error",
        });
    }
}
