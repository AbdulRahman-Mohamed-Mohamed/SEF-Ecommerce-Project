
import Joi from "joi";

// Shared query fields
const paginationAndFilterFields = {
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1),
    sort: Joi.string().trim(),
    category: Joi.string().trim(),
    brand: Joi.string().trim(),
    minPrice: Joi.number().min(0),
    maxPrice: Joi.number().min(0),
};

// Validate minimum and maximum price
const validatePriceRange = (value, helpers) => {
    const { minPrice, maxPrice } = value;

    if (
        minPrice !== undefined &&
        maxPrice !== undefined &&
        minPrice > maxPrice
    ) {
        return helpers.error("any.invalid");
    }

    return value;
};

// Get all products query validation
export const productQuerySchema = Joi.object({
    ...paginationAndFilterFields,
})
    .custom(validatePriceRange)
    .unknown(false);

// Product search query validation
export const productSearchSchema = Joi.object({
    q: Joi.string().trim(),
    ...paginationAndFilterFields,
    subcategory: Joi.string().trim(),
    tags: Joi.string().trim(),
})
    .custom(validatePriceRange)
    .unknown(false);

// Add product review validation
export const addProductReviewSchema = Joi.object({
    rating: Joi.number().integer().min(1).max(5).required(),
    comment: Joi.string().trim().max(200).allow(""),
}).unknown(false);
