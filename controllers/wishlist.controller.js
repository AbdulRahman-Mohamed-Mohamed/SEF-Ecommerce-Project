import Wishlist from "../models/Wishlist.model.js";
import Product from "../models/Product.model.js";

// create getMyWishlist fuction
export const getMyWishlist = async (req, res) => {
    try {
        const userId = req.user._id;

        const wishlist = await Wishlist.findOneAndUpdate(
            { user: userId },
            {
                $setOnInsert: {
                    user: userId,
                    products: [],
                },
            },
            {
                returnDocument: "after",
                upsert: true,
                setDefaultsOnInsert: true,
            },
        ).populate("products");

        return res.status(200).json({
            message: "Wishlist retrieved successfully",
            wishlist,
        });
    } catch (error) {
        console.error("Get wishlist error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
};

// create addToWishlist function
export const addToWishlist = async (req, res) => {
    try {
        const userId = req.user._id;
        const productId = req.params.productId;

        const searchProduct = await Product.findOne({
            _id: productId,
            isActive: true,
        });

        if (!searchProduct) {
            return res.status(404).json({
                message: "Product not found or unavailable",
            });
        }

        let wishlist;
        try {
            wishlist = await Wishlist.findOneAndUpdate(
                { user: userId },
                {
                    $addToSet: {
                        products: productId,
                    },
                },
                {
                    returnDocument: "after",
                    upsert: true,
                    setDefaultsOnInsert: true,
                    runValidators: true,
                },
            );
        } catch (error) {
            // Another concurrent request may have created this user's wishlist.
            if (error.code !== 11000) {
                throw error;
            }

            // Retry without upsert because the wishlist should now exist.
            wishlist = await Wishlist.findOneAndUpdate(
                { user: userId },
                {
                    $addToSet: {
                        products: productId,
                    },
                },
                {
                    returnDocument: "after",
                    runValidators: true,
                },
            );
        }

        if (!wishlist) {
            return res.status(500).json({
                message: "Unable to update wishlist",
            });
        }
        await wishlist.populate("products");
        return res.status(200).json({
            message: "Wishlist updated successfully",
            wishlist,
        });
    } catch {
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

// create removeFromWishlist function
export const removeFromWishlist = async (req, res) => {
    try {
        const userId = req.user._id;
        const productId = req.params.productId;

        const wishlist = await Wishlist.findOneAndUpdate(
            {
                user: userId,
                products: productId,
            },
            {
                $pull: {
                    products: productId,
                },
            },
            {
                returnDocument: "after",
            },
        );

        if (!wishlist) {
            return res.status(404).json({
                message: "Wishlist or product not found",
            });
        }

        await wishlist.populate("products");

        return res.status(200).json({
            message: "Product removed from wishlist successfully",
            wishlist,
        });
    } catch (error) {
        console.error("Remove wishlist product error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
};

// create clearWishlist function
export const clearWishlist = async (req, res) => {
    try {
        const userId = req.user._id;

        const wishlist = await Wishlist.findOneAndUpdate(
            { user: userId },
            {
                $set: {
                    products: [],
                },
            },
            {
                returnDocument: "after",
                upsert: true,
                setDefaultsOnInsert: true,
            },
        ).populate("products");

        return res.status(200).json({
            message: "Wishlist cleared successfully",
            wishlist,
        });
    } catch (error) {
        console.error("Clear wishlist error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
};
