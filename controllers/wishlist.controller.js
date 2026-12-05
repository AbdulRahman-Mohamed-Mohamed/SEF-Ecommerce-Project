    import Wishlist from "../models/Wishlist.model.js";
    import Product from "../models/Product.model.js";

    // create getMyWishlist fuction
    export const getMyWishlist = async (req, res) => {
    try {
        const userId = req.user;
        const searchWishlist = await Wishlist.findOne({ user: userId });
        if (!searchWishlist) {
        return res.status(200).json({ message: "Empty Wishlist", wishlist: [] });
        }
        return res.status(200).json({
        message: "Wishlist Retrieved Successfully",
        wishlist: searchWishlist.products,
        });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
    };

    // create addToWishlist function
    export const addToWishlist = async (req, res) => {
    try {
        const userId = req.user;
        const productId = req.params.productId;
        const searchProduct = await Product.findById(productId);
        if (!searchProduct) {
        return res.status(404).json({ message: "Product Is Not Found" });
        }
        const searchWishlist = await Wishlist.findOne({ user: userId });
        if (!searchWishlist) {
        const createWishlist = await Wishlist.create({
            user: userId,
            products: [productId],
        });
        await createWishlist.populate("products");
        return res.status(201).json({
            message: "Create New Wishlist",
            wishlist: createWishlist,
        });
        }
        const exists = searchWishlist.products.some(
        (product) => product._id.toString() === productId,
        );
        if (exists) {
        return res
            .status(400)
            .json({ message: "Product Already Exists In Wishlist" });
        }
        searchWishlist.products.push(productId);
        await searchWishlist.save();
        await searchWishlist.populate("products");
        return res.status(200).json({
        message: "Product Added To Wishlist Successfully",
        wishlist: searchWishlist,
        });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
    };

    // create removeFromWishlist function
    export const removeFromWishlist = async (req, res) => {
    try {
        const userId = req.user;
        const productId = req.params.productId;
        const searchProduct = await Product.findById(productId);
        if (!searchProduct) {
        return res.status(404).json({ message: "Product Is Not Found" });
        }
        const searchWishlist = await Wishlist.findOne({ user: userId });
        if (!searchWishlist) {
        return res.status(404).json({ message: "Empty Wishlist" });
        }
        const exists = searchWishlist.products.some(
        (product) => product._id.toString() === productId,
        );
        if (!exists) {
        return res
            .status(404)
            .json({ message: "Product Is Not Found In Wishlist" });
        }
        searchWishlist.products = searchWishlist.products.filter(
        (product) => product._id.toString() !== productId,
        );
        await searchWishlist.save();
        await searchWishlist.populate("products");
        return res.status(200).json({
        message: "Product Is Deleted Successfully",
        wishlist: searchWishlist,
        });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
    };

    // create clearWishlist function
    export const clearWishlist = async (req, res) => {
    try {
        const userId = req.user;
        const searchWishlist = await Wishlist.findOne({ user: userId });
        if (!searchWishlist) {
        return res.status(200).json({ message: "Empty Wishlist", wishlist: [] });
        }
        searchWishlist.products = [];
        await searchWishlist.save();
        return res
        .status(200)
        .json({
            message: "Clear Wishlist is Deleted Successfully",
            wishlist: searchWishlist,
        });
    } catch (error) {
        return res.status(500).json({ message: "Internal Server Error" });
    }
    };
