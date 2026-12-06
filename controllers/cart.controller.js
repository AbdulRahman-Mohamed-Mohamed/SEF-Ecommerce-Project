
import Cart from "../models/Cart.model.js";
import Product from "../models/Product.model.js";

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
        let cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            cart = await Cart.create({
                user: req.user._id,
            });
        }

        return res.status(200).json({
            message: "Cart retrieved successfully",
            cart,
        });
    } catch (error) {
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}


// Add product to cart
export async function addToCart(req, res) {
    let stockReserved = false;
    let productId;
    let quantity;

    try {
        ({ productId, quantity = 1 } = req.body);

        // 1. Find product
        const product = await Product.findById(productId);

        if (!product || !product.isActive) {
            return res.status(404).json({
                message: "Product not found or inactive",
            });
        }

        // 2. Find user's cart
        let cart = await Cart.findOne({ user: req.user._id });

        // 3. Check and deduct the requested quantity atomically
        const stockUpdate = await Product.updateOne(
            {
                _id: productId,
                isActive: true,
                stock: { $gte: quantity },
            },
            {
                $inc: { stock: -quantity },
            }
        );

        if (stockUpdate.modifiedCount === 0) {
            return res.status(400).json({
                message: "Insufficient product stock",
            });
        }

        stockReserved = true;

        // 4. Prepare cart item
        const cartItem = {
            product: product._id,
            name: product.name,
            image: product.images[0].url,
            price: product.discountPrice ?? product.price,
            quantity,
        };

        // 5. Create cart if it does not exist
        if (!cart) {
            cart = await Cart.create({
                user: req.user._id,
                items: [cartItem],
            });
        } else {
            // 6. Check if product already exists in cart
            const existingItem = cart.items.find(
                (item) => item.product.toString() === productId
            );

            if (existingItem) {
                existingItem.quantity += quantity;
            } else {
                cart.items.push(cartItem);
            }

            // 7. Save cart
            await cart.save();
        }

        return res.status(200).json({
            message: "Product added to cart successfully",
            cart,
        });
    } catch (error) {
        // Restore stock if cart operation fails
        if (stockReserved) {
            await Product.updateOne(
                { _id: productId },
                { $inc: { stock: quantity } }
            );
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
// Update cart item quantity
export async function updateCartItem(req, res) {
    let stockAdjusted = false;
    let stockDifference = 0;
    let productId;

    try {
        ({ productId, quantity } = req.body);

        // 1. Find user's cart
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found",
            });
        }

        // 2. Find product in cart
        const cartItem = cart.items.find(
            (item) => item.product.toString() === productId
        );

        if (!cartItem) {
            return res.status(404).json({
                message: "Product not found in cart",
            });
        }

        // 3. Find product in database
        const product = await Product.findById(productId);

        if (!product || !product.isActive) {
            return res.status(404).json({
                message: "Product not found or inactive",
            });
        }

        // 4. Calculate quantity difference
        const oldQuantity = cartItem.quantity;
        stockDifference = quantity - oldQuantity;

        // 5. Adjust product stock by the difference
        if (stockDifference !== 0) {
            const stockUpdate = await Product.updateOne(
                {
                    _id: productId,
                    ...(stockDifference > 0
                        ? { stock: { $gte: stockDifference } }
                        : {}),
                },
                {
                    $inc: { stock: -stockDifference },
                }
            );

            if (stockUpdate.modifiedCount === 0) {
                return res.status(
                    stockDifference > 0 ? 400 : 404
                ).json({
                    message: stockDifference > 0
                        ? "Insufficient product stock"
                        : "Product not found",
                });
            }

            stockAdjusted = true;
        }

        // 6. Update cart item quantity
        cartItem.quantity = quantity;

        // 7. Save cart
        await cart.save();

        return res.status(200).json({
            message: "Cart item updated successfully",
            cart,
        });
    } catch (error) {
        // Restore stock if saving the cart fails
        if (stockAdjusted) {
            try {
                await Product.updateOne(
                    { _id: productId },
                    { $inc: { stock: stockDifference } }
                );
            } catch (rollbackError) {
                console.error("Failed to restore product stock:", rollbackError);
            }
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
// Remove product from cart
export async function removeFromCart(req, res) {
    let stockRestored = false;
    let removedQuantity = 0;
    let productId;

    try {
        productId = req.params.productId;

        // 1. Find user's cart
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found",
            });
        }

        // 2. Find product in cart
        const itemIndex = cart.items.findIndex(
            (item) => item.product.toString() === productId
        );

        if (itemIndex === -1) {
            return res.status(404).json({
                message: "Product not found in cart",
            });
        }

        // 3. Get removed quantity
        removedQuantity = cart.items[itemIndex].quantity;

        // 4. Restore quantity to product stock
        const stockUpdate = await Product.updateOne(
            { _id: productId },
            { $inc: { stock: removedQuantity } }
        );

        if (stockUpdate.modifiedCount === 0) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        stockRestored = true;

        // 5. Remove product from cart
        cart.items.splice(itemIndex, 1);

        // 6. Save cart
        await cart.save();

        return res.status(200).json({
            message: "Product removed from cart successfully",
            cart,
        });
    } catch (error) {
        // Restore original stock if saving the cart fails
        if (stockRestored) {
            try {
                await Product.updateOne(
                    { _id: productId },
                    { $inc: { stock: -removedQuantity } }
                );
            } catch (rollbackError) {
                console.error("Failed to restore original product stock:", rollbackError);
            }
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
// Apply coupon to cart
export async function applyCoupon(req, res) {
    try {
        // 1. Get coupon code
        const { code } = req.body;

        // 2. Find coupon in static coupon objects
        const coupon = staticCouponObjects[code];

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
    } catch (error) {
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
    } catch (error) {
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
// Clear all items from cart
export async function clearCart(req, res) {
    const restoredProducts = [];

    try {
        // 1. Find user's cart
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found",
            });
        }

        // 2. Restore all cart item quantities to product stock
        for (const item of cart.items) {
            const stockUpdate = await Product.updateOne(
                { _id: item.product },
                { $inc: { stock: item.quantity } }
            );

            if (stockUpdate.modifiedCount === 0) {
                throw new Error(
                    `Product not found: ${item.product}`
                );
            }

            restoredProducts.push({
                productId: item.product,
                quantity: item.quantity,
            });
        }

        // 3. Remove all items
        cart.items = [];

        // 4. Remove applied coupon
        cart.coupon = null;

        // 5. Save cart
        await cart.save();

        return res.status(200).json({
            message: "Cart cleared successfully",
            cart,
        });
    } catch (error) {
        // Roll back restored stock if the cart operation fails
        for (const item of restoredProducts) {
            try {
                await Product.updateOne(
                    { _id: item.productId },
                    { $inc: { stock: -item.quantity } }
                );
            } catch (rollbackError) {
                console.error(
                    "Failed to roll back product stock:",
                    rollbackError
                );
            }
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}