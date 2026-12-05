import Wishlist from "../models/Wishlist.model.js";

// create getAllWishlist function
export const getAllWishlist = async (req, res) => {
  try {
    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    if (page < 1 || !Number.isInteger(page)) {
      return res
        .status(400)
        .json({ message: "Page must be a positive integer & begin from 1" });
    }
    const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);
    if (limit < 1 || limit > 100 || !Number.isInteger(limit)) {
      return res.status(400).json({
        message: "Limit must be a positive integer between 1 and 100",
      });
    }
    const skip = (page - 1) * limit;
    const wishlists = await Wishlist.find()
      .populate("user", "username email")
      .limit(limit)
      .skip(skip);
    const total = await Wishlist.countDocuments();
    const totalPages = Math.ceil(total / limit);
    return res.status(200).json({
      message: "successful",
      wishlists,
      pagination: { page, limit, total, totalPages },
    });
  } catch (error) {
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

//create getWishlistStats function
export const getWishlistStats = async (req, res) => {
  try {
    const stats = await Wishlist.aggregate([
      {
        $unwind: "$products",
      },
      {
        $group: {
          _id: "$products",
          count: { $sum: 1 },
        },
      },
      {
        $sort: {
          count: -1,
        },
      },
      {
        $limit: 10,
      },
      {
        $lookup: {
          from: "products",
          as: "product",
          localField: "_id",
          foreignField: "_id",
        },
      },
      {
        $unwind: "$product",
      },
      {
        $project: {
          _id: 0,
          product: 1,
          count: 1,
        },
      },
    ]);
    return res.status(200).json({ message: "successful", stats });
  } catch (error) {
    return res.status(500).json({ message: "Internal Server Error" });
  }
};
