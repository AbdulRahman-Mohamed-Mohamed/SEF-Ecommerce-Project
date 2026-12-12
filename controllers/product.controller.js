import Product from "../models/Product.model.js";
import uploadToCloudinary from "../utils/uploadToCloudinary.js";
import deleteFromCloudinary from "../utils/deleteFromCloudinary.js";
import mongoose from "mongoose";

export const createProduct = async (req, res) => {
    let uploadedImages = [];

    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                message: "At least one product image is required",
            });
        }

        const uploadResults = await Promise.allSettled(
            req.files.map((file) => uploadToCloudinary(file.buffer)),
        );

        uploadedImages = uploadResults
            .filter((result) => result.status === "fulfilled")
            .map((result) => result.value);

        const failedUploads = uploadResults.some(
            (result) => result.status === "rejected",
        );

        if (failedUploads) {
            const cleanupResults = await Promise.allSettled(
                uploadedImages.map((image) =>
                    deleteFromCloudinary(image.public_id),
                ),
            );

            const failedCleanup = cleanupResults
                .map((result, index) =>
                    result.status === "rejected"
                        ? uploadedImages[index].public_id
                        : null,
                )
                .filter(Boolean);

            return res.status(500).json({
                message: "Failed to upload product images",
                ...(failedCleanup.length > 0 && {
                    warning:
                        "Some uploaded images could not be deleted from Cloudinary",
                    failedCleanup,
                }),
            });
        }

        const allowedFields = [
            "name",
            "shortDescription",
            "description",
            "price",
            "discountPrice",
            "stock",
            "sku",
            "category",
            "subcategory",
            "brand",
            "tags",
            "featured",
            "isActive",
        ];

        const productData = {};

        for (const field of allowedFields) {
            if (Object.hasOwn(req.body, field)) {
                productData[field] = req.body[field];
            }
        }

        const product = new Product({
            ...productData,
            images: uploadedImages,
            createdBy: req.user._id,
        });

        await product.save();

        return res.status(201).json({
            message: "Product created successfully",
            product,
        });
    } catch (error) {
        const cleanupResults = await Promise.allSettled(
            uploadedImages.map((image) =>
                deleteFromCloudinary(image.public_id),
            ),
        );

        const failedCleanup = cleanupResults
            .map((result, index) =>
                result.status === "rejected"
                    ? uploadedImages[index].public_id
                    : null,
            )
            .filter(Boolean);

        if (error.code === 11000) {
            console.error("Duplicate product field:", error.keyValue);

            return res.status(409).json({
                message: "A product with this unique value already exists",
                ...(failedCleanup.length > 0 && { failedCleanup }),
            });
        }

        console.error("Create product error:", error);

        return res.status(500).json({
            message: "Failed to create product",
            ...(failedCleanup.length > 0 && { failedCleanup }),
        });
    }
};

export const getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        const product = await Product.findById(id);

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

export const updateProduct = async (req, res) => {
    let uploadedImages = [];
    let productSaved = false;

    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        const imagesToDelete = req.body.imagesToDelete || [];

        // Validate imagesToDelete
        if (
            !Array.isArray(imagesToDelete) ||
            !imagesToDelete.every((publicId) => typeof publicId === "string")
        ) {
            return res.status(400).json({
                message: "imagesToDelete must be an array of public IDs",
            });
        }

        // Check whether the request contains actual changes
        const hasDataChanges = Object.keys(req.body).some(
            (field) => field !== "imagesToDelete",
        );

        const hasNewImages = req.files && req.files.length > 0;
        const hasImagesToDelete = imagesToDelete.length > 0;

        if (!hasDataChanges && !hasNewImages && !hasImagesToDelete) {
            return res.status(400).json({
                message: "No changes provided",
            });
        }

        // Make sure all requested images belong to this product
        const oldImages = [...product.images];

        const existingPublicIds = oldImages.map((image) => image.public_id);

        const invalidPublicIds = imagesToDelete.filter(
            (publicId) => !existingPublicIds.includes(publicId),
        );

        if (invalidPublicIds.length > 0) {
            return res.status(400).json({
                message: "Some image public IDs do not belong to this product",
                invalidPublicIds,
            });
        }

        // Prepare and validate product data BEFORE uploading images
        const allowedFields = [
            "name",
            "shortDescription",
            "description",
            "price",
            "discountPrice",
            "stock",
            "sku",
            "category",
            "subcategory",
            "brand",
            "tags",
            "featured",
            "isActive",
        ];

        const productData = {};

        for (const field of allowedFields) {
            if (Object.hasOwn(req.body, field)) {
                productData[field] = req.body[field];
            }
        }

        const finalPrice = productData.price ?? product.price;

        const finalDiscountPrice =
            productData.discountPrice !== undefined
                ? productData.discountPrice
                : product.discountPrice;

        if (
            finalDiscountPrice != null &&
            finalDiscountPrice > 0 &&
            finalDiscountPrice >= finalPrice
        ) {
            return res.status(400).json({
                message: "Discount price must be less than the original price",
            });
        }

        // Upload new images
        if (req.files && req.files.length > 0) {
            const uploadResults = await Promise.allSettled(
                req.files.map((file) => uploadToCloudinary(file.buffer)),
            );

            uploadedImages = uploadResults
                .filter((result) => result.status === "fulfilled")
                .map((result) => result.value);

            const failedUploads = uploadResults.some(
                (result) => result.status === "rejected",
            );

            if (failedUploads) {
                const cleanupResults = await Promise.allSettled(
                    uploadedImages.map((image) =>
                        deleteFromCloudinary(image.public_id),
                    ),
                );

                const failedCleanup = cleanupResults
                    .map((result, index) =>
                        result.status === "rejected"
                            ? uploadedImages[index].public_id
                            : null,
                    )
                    .filter(Boolean);

                return res.status(500).json({
                    message: "Failed to upload new product images",
                    ...(failedCleanup.length > 0 && {
                        warning:
                            "Some uploaded images could not be deleted from Cloudinary",
                        failedCleanup,
                    }),
                });
            }
        }

        // Keep images that were not requested for deletion
        const remainingImages = oldImages.filter(
            (image) => !imagesToDelete.includes(image.public_id),
        );

        const updatedImages = [...remainingImages, ...uploadedImages];

        // A product must always have at least one image
        if (updatedImages.length === 0) {
            return res.status(400).json({
                message: "A product must have at least one image",
            });
        }

        // Identify old images before updating the product
        const oldImagesToDelete = oldImages.filter((image) =>
            imagesToDelete.includes(image.public_id),
        );

        Object.assign(product, productData);
        product.images = updatedImages;

        await product.save();
        productSaved = true;

        // Delete old images only after successful database update
        const deletionResults = await Promise.allSettled(
            oldImagesToDelete.map((image) =>
                deleteFromCloudinary(image.public_id),
            ),
        );

        const failedDeletions = deletionResults
            .map((result, index) =>
                result.status === "rejected"
                    ? oldImagesToDelete[index].public_id
                    : null,
            )
            .filter(Boolean);

        if (failedDeletions.length > 0) {
            console.error(
                "Failed to delete old product images from Cloudinary:",
                failedDeletions,
            );
        }

        return res.status(200).json({
            message: "Product updated successfully",
            product,
            ...(failedDeletions.length > 0 && {
                warning: "Some old images could not be deleted from Cloudinary",
                failedDeletions,
            }),
        });
    } catch (error) {
        if (!productSaved) {
            const cleanupResults = await Promise.allSettled(
                uploadedImages.map((image) =>
                    deleteFromCloudinary(image.public_id),
                ),
            );

            const failedCleanup = cleanupResults
                .map((result, index) =>
                    result.status === "rejected"
                        ? uploadedImages[index].public_id
                        : null,
                )
                .filter(Boolean);

            if (failedCleanup.length > 0) {
                console.error(
                    "Failed to clean up newly uploaded product images:",
                    failedCleanup,
                );
            }
        }

        if (error.name === "VersionError") {
            return res.status(409).json({
                message:
                    "This product was modified by another request. Please reload it and try again",
            });
        }

        if (error.code === 11000) {
            console.error("Duplicate product field:", error.keyValue);

            return res.status(409).json({
                message: "A product with this unique value already exists",
            });
        }

        return res.status(500).json({
            message: "Failed to update product",
            error: error.message,
        });
    }
};

export const deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        const product = await Product.findById(id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        const imagesToDelete = [...product.images];

        const deletionResults = await Promise.allSettled(
            imagesToDelete.map((image) =>
                deleteFromCloudinary(image.public_id),
            ),
        );

        const failedDeletions = deletionResults
            .map((result, index) =>
                result.status === "rejected"
                    ? imagesToDelete[index].public_id
                    : null,
            )
            .filter(Boolean);

        // Do not delete the product if any image deletion failed
        if (failedDeletions.length > 0) {
            console.error(
                "Failed to delete product images from Cloudinary:",
                failedDeletions,
            );

            return res.status(502).json({
                message:
                    "Failed to delete all product images. Product was not deleted",
                failedDeletions,
            });
        }

        await Product.findByIdAndDelete(id);

        return res.status(200).json({
            message: "Product and its images deleted successfully",
        });
    } catch (error) {
        console.error("Delete product error:", error);

        return res.status(500).json({
            message: "Failed to delete product",
        });
    }
};
