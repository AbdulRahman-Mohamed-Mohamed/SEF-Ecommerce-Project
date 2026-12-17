import Product from "../models/Product.model.js";
import mongoose from "mongoose";

// Allowed fields for sorting
const sortOptions = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    rating_desc: { averageRating: -1 },
};

const buildSortObject = (sort) => {
    return sortOptions[sort] || sortOptions.newest;
};

// Build price filter
const buildPriceFilter = (query) => {
    const priceFilter = {};

    if (query.minPrice !== undefined) {
        priceFilter.$gte = query.minPrice;
    }

    if (query.maxPrice !== undefined) {
        priceFilter.$lte = query.maxPrice;
    }

    return Object.keys(priceFilter).length ? { price: priceFilter } : {};
};

// Get all active products
export async function getAllProducts(req, res) {
    try {
        const query = req.validated?.query || {};

        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;

        const filter = {
            isActive: true,
            ...buildPriceFilter(query),
        };

        if (query.category) {
            filter.category = query.category.toLowerCase();
        }

        if (query.brand) {
            filter.brand = query.brand;
        }

        const [products, totalProducts] = await Promise.all([
            Product.find(filter)
                .sort(buildSortObject(query.sort))
                .skip(skip)
                .limit(limit)
                .select("-reviews")
                .lean(),

            Product.countDocuments(filter),
        ]);

        return res.status(200).json({
            message: "Products retrieved successfully",
            products,
            pagination: {
                currentPage: page,
                limit,
                totalProducts,
                totalPages: Math.ceil(totalProducts / limit),
            },
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Search active products
export async function searchProducts(req, res) {
    try {
        const query = req.validated?.query || {};

        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;

        const filter = {
            isActive: true,
            ...buildPriceFilter(query),
        };

        if (query.q) {
            filter.$text = { $search: query.q };
        }

        if (query.category) {
            filter.category = query.category.toLowerCase();
        }

        if (query.subcategory) {
            filter.subcategory = query.subcategory;
        }

        if (query.brand) {
            filter.brand = query.brand;
        }

        if (query.tags) {
            const tags = (
                Array.isArray(query.tags) ? query.tags : query.tags.split(",")
            )
                .map((tag) => tag.trim())
                .filter(Boolean);

            if (tags.length > 0) {
                filter.tags = { $in: tags };
            }
        }

        const [products, totalProducts] = await Promise.all([
            Product.find(filter)
                .sort(buildSortObject(query.sort))
                .skip(skip)
                .limit(limit)
                .select("-reviews"),

            Product.countDocuments(filter),
        ]);

        return res.status(200).json({
            message: "Products search completed successfully",
            products,
            pagination: {
                currentPage: page,
                limit,
                totalProducts,
                totalPages: Math.ceil(totalProducts / limit),
            },
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

export const getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        const product = await Product.findOne({
            _id: id,
            isActive: true,
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        return res.status(200).json({
            message: "Product retrieved successfully",
            product,
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to retrieve product",
            error: error.message,
        });
    }
};

// Add a review to a product
export async function addProductReview(req, res) {
    try {
        const { id } = req.params;
        const { rating, comment } = req.body;

        const product = await Product.findOne({
            _id: id,
            isActive: true,
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        const alreadyReviewed = product.reviews.some(
            (review) => review.user.toString() === req.user._id.toString(),
        );

        if (alreadyReviewed) {
            return res.status(409).json({
                message: "You have already reviewed this product",
            });
        }

        product.reviews.push({
            user: req.user._id,
            rating,
            comment,
        });

        product.calcAverageRating();

        await product.save();

        return res.status(201).json({
            message: "Review added successfully",
            review: product.reviews[product.reviews.length - 1],
            averageRating: product.averageRating,
            numReviews: product.numReviews,
        });
    } catch (error) {
        console.error(error);

        if (error.name === "VersionError") {
            return res.status(409).json({
                message:
                    "You have already reviewed this product or it was updated concurrently. Please retry.",
            });
        }

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Delete a product review
export async function deleteProductReview(req, res) {
    try {
        const { id, rid } = req.params;

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        const review = product.reviews.id(rid);

        if (!review) {
            return res.status(404).json({
                message: "Review not found",
            });
        }

        const isReviewOwner =
            review.user.toString() === req.user._id.toString();

        const isAdmin = req.user.role === "admin";

        if (!isReviewOwner && !isAdmin) {
            return res.status(403).json({
                message: "You are not allowed to delete this review",
            });
        }

        review.deleteOne();

        product.calcAverageRating();

        await product.save();

        return res.status(200).json({
            message: "Review deleted successfully",
            averageRating: product.averageRating,
            numReviews: product.numReviews,
        });
    } catch (error) {
        console.error(error);

        if (error.name === "VersionError") {
            return res.status(409).json({
                message:
                    "Product reviews were updated concurrently. Please retry.",
            });
        }

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid product or review ID",
            });
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Get all reviews for a product
export async function getProductReviews(req, res) {
    try {
        const { id } = req.params;

        const product = await Product.findOne({
            _id: id,
            isActive: true,
        }).select("reviews averageRating numReviews");

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        return res.status(200).json({
            message: "Product reviews retrieved successfully",
            reviews: product.reviews,
            averageRating: product.averageRating,
            numReviews: product.numReviews,
        });
    } catch (error) {
        console.error(error);

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
