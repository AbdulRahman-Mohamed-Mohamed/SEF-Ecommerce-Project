import Order from "../models/Order.model.js";
import Product from "../models/Product.model.js";
import User from "../models/User.model.js";

// Get admin dashboard statistics
export async function getDashboardStats(req, res) {
    try {
        const [
            revenueResult,
            totalOrders,
            ordersByStatus,
            topProducts,
            dailyRevenueResult,  
            latestOrders,
            totalCustomers,
            totalProducts,
            activeProducts,
        ] = await Promise.all([
           
            Order.aggregate([
                {
                    $facet: {
                        paidOrders: [
                            { $match: { paymentStatus: "paid" } },
                            {
                                $group: {
                                    _id: null,
                                    totalRevenue: {
                                        $sum: { $ifNull: ["$totalPrice", 0] },
                                    },
                                },
                            },
                        ],
                    },
                },
                {
                    $project: {
                        _id: 0,
                        totalRevenue: {
                            $ifNull: [
                                { $arrayElemAt: ["$paidOrders.totalRevenue", 0] },
                                0,
                            ],
                        },
                    },
                },
            ]),


            Order.countDocuments(),

            Order.aggregate([
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 },
                    },
                },
            ]),

           
            Order.aggregate([
                {
                    $match: {
                        status: { $nin: ["cancelled", "returned"] },
                    },
                },
                { $unwind: "$items" },
                {
                    $group: {
                        _id: "$items.product",
                        totalSold: { $sum: "$items.quantity" },
                    },
                },
                { $sort: { totalSold: -1 } },
                { $limit: 5 },
                {
                    $lookup: {
                        from: "products",
                        localField: "_id",
                        foreignField: "_id",
                        as: "product",
                    },
                },
                {
                    $unwind: {
                        path: "$product",
                        preserveNullAndEmptyArrays: true,
                    },
                },
                {
                    $project: {
                        _id: 0,
                        productId: "$_id",
                        name: "$product.name",
                        image: {
                            $ifNull: [
                                { $arrayElemAt: ["$product.images.url", 0] },
                                null,
                            ],
                        },
                        price: "$product.price",
                        totalSold: 1,
                    },
                },
            ]),


            Order.aggregate([
                {
                    $match: {
                        paymentStatus: "paid",
                        createdAt: {
                            $gte: new Date(
                                Date.UTC(
                                    new Date().getUTCFullYear(),
                                    new Date().getUTCMonth(),
                                    new Date().getUTCDate() - 6
                                )
                            ),
                            $lt: new Date(
                                Date.UTC(
                                    new Date().getUTCFullYear(),
                                    new Date().getUTCMonth(),
                                    new Date().getUTCDate() + 1
                                )
                            ),
                        },
                    },
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$createdAt",
                                timezone: "UTC",
                            },
                        },
                        revenue: { $sum: "$totalPrice" },
                    },
                },
                { $sort: { _id: 1 } },
            ]),

            Order.find()
                .select(
                    "_id user totalPrice paymentMethod paymentStatus status createdAt"
                )
                .populate("user", "username email")
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),


            User.countDocuments({ role: "customer" }),

            Product.countDocuments(),

            Product.countDocuments({ isActive: true }),
        ]);

        const today = new Date();

        const revenueMap = new Map(
            dailyRevenueResult.map(({ _id, revenue }) => [_id, revenue])
        );

        const dailyRevenue = Array.from({ length: 7 }, (_, index) => {
            const date = new Date(
                Date.UTC(
                    today.getUTCFullYear(),
                    today.getUTCMonth(),
                    today.getUTCDate() - 6 + index
                )
            );

            const dateString = date.toISOString().slice(0, 10);

            return {
                date: dateString,
                revenue: revenueMap.get(dateString) ?? 0,
            };
        });

        const statusCounts = {
            pending: 0,
            confirmed: 0,
            processing: 0,
            shipped: 0,
            delivered: 0,
            cancelled: 0,
            returned: 0,
        };

        ordersByStatus.forEach(({ _id, count }) => {
            if (_id in statusCounts) {
                statusCounts[_id] = count;
            }
        });

        return res.status(200).json({
            message: "Dashboard statistics retrieved successfully",
            stats: {
                revenue: revenueResult[0]?.totalRevenue ?? 0,

                orders: {
                    total: totalOrders,
                    byStatus: statusCounts,
                },

                topProducts,
                dailyRevenue,
                recentOrders: latestOrders,
                totalCustomers,

                additionalProductStats: {
                    totalProducts,
                    activeProducts,
                },
            },
        });

    } catch (error) {
        console.error("Get dashboard stats error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}
