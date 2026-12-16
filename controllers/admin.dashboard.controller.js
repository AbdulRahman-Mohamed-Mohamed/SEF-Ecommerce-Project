import Order from "../models/Order.model.js";
import Product from "../models/Product.model.js";
import User from "../models/User.model.js";

// Get admin dashboard statistics
export async function getDashboardStats(req, res) {
    try {
        const today = new Date();

        const currentMonthStart = new Date(
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1),
        );

        const nextMonthStart = new Date(
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1),
        );

        const lastMonthStart = new Date(
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1),
        );

        const startDate = new Date(
            Date.UTC(
                today.getUTCFullYear(),
                today.getUTCMonth(),
                today.getUTCDate() - 6,
            ),
        );

        const endDate = new Date(
            Date.UTC(
                today.getUTCFullYear(),
                today.getUTCMonth(),
                today.getUTCDate() + 1,
            ),
        );

        const [
            revenueResult,
            totalOrders,
            ordersByStatus,
            topProducts,
            dailyRevenueResult,
            dailyOrdersResult,
            latestOrders,
            totalCustomers,
            totalProducts,
            activeProducts,
        ] = await Promise.all([
            Order.aggregate([
                {
                    $facet: {
                        allTimeRevenue: [
                            {
                                $match: {
                                    paymentStatus: "paid",
                                    status: { $ne: "returned" },
                                },
                            },
                            {
                                $group: {
                                    _id: null,
                                    total: { $sum: "$totalPrice" },
                                },
                            },
                        ],

                        currentMonthRevenue: [
                            {
                                $match: {
                                    paymentStatus: "paid",
                                    status: { $ne: "returned" },
                                    paidAt: {
                                        $gte: currentMonthStart,
                                        $lt: nextMonthStart,
                                    },
                                },
                            },
                            {
                                $group: {
                                    _id: null,
                                    total: { $sum: "$totalPrice" },
                                },
                            },
                        ],

                        lastMonthRevenue: [
                            {
                                $match: {
                                    paymentStatus: "paid",
                                    status: { $ne: "returned" },
                                    paidAt: {
                                        $gte: lastMonthStart,
                                        $lt: currentMonthStart,
                                    },
                                },
                            },
                            {
                                $group: {
                                    _id: null,
                                    total: { $sum: "$totalPrice" },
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
                                { $arrayElemAt: ["$allTimeRevenue.total", 0] },
                                0,
                            ],
                        },

                        currentMonthRevenue: {
                            $ifNull: [
                                {
                                    $arrayElemAt: [
                                        "$currentMonthRevenue.total",
                                        0,
                                    ],
                                },
                                0,
                            ],
                        },

                        lastMonthRevenue: {
                            $ifNull: [
                                {
                                    $arrayElemAt: [
                                        "$lastMonthRevenue.total",
                                        0,
                                    ],
                                },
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
                        paymentStatus: "paid",
                        status: { $nin: ["cancelled", "returned"] },
                    },
                },
                {
                    $unwind: "$items",
                },
                {
                    $group: {
                        _id: "$items.product",

                        totalSold: {
                            $sum: "$items.quantity",
                        },

                        totalRevenue: {
                            $sum: {
                                $multiply: ["$items.price", "$items.quantity"],
                            },
                        },
                    },
                },
                {
                    $sort: {
                        totalSold: -1,
                        totalRevenue: -1,
                    },
                },
                {
                    $limit: 5,
                },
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
                        totalRevenue: 1,
                    },
                },
            ]),

            Order.aggregate([
                {
                    $match: {
                        paymentStatus: "paid",
                        status: { $ne: "returned" },
                        paidAt: {
                            $gte: startDate,
                            $lt: endDate,
                        },
                    },
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: "%Y-%m-%d",
                                date: "$paidAt",
                                timezone: "UTC",
                            },
                        },
                        revenue: { $sum: "$totalPrice" },
                    },
                },
                { $sort: { _id: 1 } },
            ]),

            Order.aggregate([
                {
                    $match: {
                        createdAt: {
                            $gte: startDate,
                            $lt: endDate,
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
                        count: { $sum: 1 },
                    },
                },
                {
                    $sort: { _id: 1 },
                },
            ]),

            Order.find()
                .select(
                    "_id user totalPrice paymentMethod paymentStatus status createdAt",
                )
                .populate("user", "username email")
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),

            User.countDocuments({ role: "customer" }),

            Product.countDocuments(),

            Product.countDocuments({ isActive: true }),
        ]);

        const {
            totalRevenue = 0,
            currentMonthRevenue = 0,
            lastMonthRevenue = 0,
        } = revenueResult[0] || {};

        const revenueGrowthPercentage =
            lastMonthRevenue === 0
                ? null
                : Number(
                      (
                          ((currentMonthRevenue - lastMonthRevenue) /
                              lastMonthRevenue) *
                          100
                      ).toFixed(2),
                  );

        const revenueMap = new Map(
            dailyRevenueResult.map(({ _id, revenue }) => [_id, revenue]),
        );

        const dailyOrdersMap = new Map(
            dailyOrdersResult.map(({ _id, count }) => [_id, count]),
        );

        const dailyOrders = Array.from({ length: 7 }, (_, index) => {
            const date = new Date(
                Date.UTC(
                    today.getUTCFullYear(),
                    today.getUTCMonth(),
                    today.getUTCDate() - 6 + index,
                ),
            );

            const dateString = date.toISOString().slice(0, 10);

            return {
                date: dateString,
                count: dailyOrdersMap.get(dateString) ?? 0,
            };
        });

        const dailyRevenue = Array.from({ length: 7 }, (_, index) => {
            const date = new Date(
                Date.UTC(
                    today.getUTCFullYear(),
                    today.getUTCMonth(),
                    today.getUTCDate() - 6 + index,
                ),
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
                revenue: totalRevenue,
                monthlyRevenue: {
                    currentMonth: currentMonthRevenue,
                    lastMonth: lastMonthRevenue,
                    growthPercentage: revenueGrowthPercentage,
                },
                orders: {
                    total: totalOrders,
                    byStatus: statusCounts,
                },

                topProducts,
                dailyRevenue,
                dailyOrders,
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
