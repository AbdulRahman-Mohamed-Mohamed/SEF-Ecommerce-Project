import Wishlist from "../models/Wishlist.model.js";

// create getAllWishlists function
export const getAllWishlists = async (req, res) => {
    try {
        const { page, limit } = req.validated.query;

        const skip = (page - 1) * limit;

        const [wishlists, total] = await Promise.all([
            Wishlist.find()
                .populate("user", "username email")
                .populate("products", "name images price averageRating")      
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit),

            Wishlist.countDocuments(),
        ]);

        const totalPages = Math.ceil(total / limit);

        return res.status(200).json({
            message: "Wishlists retrieved successfully",
            wishlists,
            pagination: {
                page,
                limit,
                total,
                totalPages,
            },
        });
    } catch (error) {
        console.error("Get all wishlists error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
};

//create getWishlistStats function
export const getWishlistStats = async (req, res) => {
    try {
        const stats = await Wishlist.aggregate([
            // 1. Split the products array into separate documents
            {
                $unwind: "$products",
            },
            // 2. Keep each product only once per wishlist
            {
                $group: {
                    _id: {
                        wishlistId: "$_id",
                        productId: "$products",
                    },
                },
            },
            // 3. Count how many different wishlists contain each product
            {
                $group: {
                    _id: "$_id.productId",
                    count: { $sum: 1 },
                },
            },
            // 4. Sort by wishlist count, then product ID for stable ordering
            {
                $sort: {
                    count: -1,
                    _id: 1,
                },
            },
            // 5. Return only the top 10 products
            {
                $limit: 10,
            },
            // 6. Retrieve product details
            {
                $lookup: {
                    from: "products",
                    localField: "_id",
                    foreignField: "_id",
                    as: "product",
                },
            },
            // 7. Convert the product array into an object
            {
                $unwind: "$product",
            },
          
            // 8. Select the response fields
            {
                $project: {
                    _id: 0,
                    productId: "$product._id",
                    name: "$product.name",
                    image: {
                        $ifNull: [
                            { $arrayElemAt: ["$product.images.url", 0] },
                            null,
                        ],
                    },
                    price: "$product.price",
                    averageRating: "$product.averageRating",
                    count: 1,
                },
            },
        ]);

      
        return res.status(200).json({
            message: "Wishlist statistics retrieved successfully",
            stats, 
        });
    } catch (error) {
        console.error("Get wishlist stats error:", error);
        return res.status(500).json({
            message: "Internal Server Error" 
        });
    }
};
