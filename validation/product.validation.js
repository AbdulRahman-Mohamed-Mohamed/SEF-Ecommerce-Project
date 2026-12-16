import Joi from "joi";

// Shared helpers
const jsonArraySchema = Joi.string().custom((value, helpers) => {
    let parsed;

    try {
        parsed = JSON.parse(value);
    } catch {
        return helpers.error("any.invalid");
    }

    if (
        !Array.isArray(parsed) ||
        !parsed.every((item) => typeof item === "string")
    ) {
        return helpers.error("any.invalid");
    }

    return parsed;
}, "JSON array parser");

const stringArraySchema = Joi.alternatives().try(
    Joi.array().items(Joi.string()),
    jsonArraySchema,
);

// Admin product CRUD
export const createProductSchema = Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),

    shortDescription: Joi.string().trim().min(1).max(500).required(),

    description: Joi.string().trim().min(1).required(),

    price: Joi.number().min(0).required(),

    discountPrice: Joi.number().min(0).less(Joi.ref("price")).allow(0, null),

    stock: Joi.number().integer().min(0).required(),

    sku: Joi.string().trim().min(1),

    category: Joi.string().trim().min(1).lowercase().required(),

    subcategory: Joi.string().trim().min(1),

    brand: Joi.string().trim().min(1),
    tags: stringArraySchema,

    featured: Joi.boolean(),

    isActive: Joi.boolean(),
}).unknown(false);

export const updateProductSchema = Joi.object({
    name: Joi.string().trim().min(1).max(200),

    shortDescription: Joi.string().trim().min(1).max(500),

    description: Joi.string().trim().min(1),

    price: Joi.number().min(0),

    discountPrice: Joi.number()
        .min(0)
        .when("price", {
            is: Joi.exist(),
            then: Joi.number().less(Joi.ref("price")),
        })
        .allow(0, null),

    stock: Joi.number().integer().min(0),

    sku: Joi.string().trim().min(1),

    category: Joi.string().trim().min(1).lowercase(),

    subcategory: Joi.string().trim().min(1),

    brand: Joi.string().trim().min(1),

    tags: stringArraySchema,

    featured: Joi.boolean(),

    isActive: Joi.boolean(),
    imagesToDelete: stringArraySchema,
}).unknown(false);

// Shared query fields
const paginationAndFilterFields = {
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    sort: Joi.string()
        .valid("newest", "oldest", "price_asc", "price_desc", "rating_desc")
        .trim()
        .default("newest"),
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
    q: Joi.string().trim().min(1),
    ...paginationAndFilterFields,
    subcategory: Joi.string().trim(),
    tags: Joi.alternatives().try(
        Joi.string().trim().min(1),
        Joi.array().items(Joi.string().trim().min(1)),
    ),
})
    .custom(validatePriceRange)
    .unknown(false);

// Add product review validation
export const addProductReviewSchema = Joi.object({
    rating: Joi.number().integer().min(1).max(5).required(),
    comment: Joi.string().trim().max(200).allow(""),
}).unknown(false);

// Product route params validation
export const productIdParamsSchema = Joi.object({
    id: Joi.string().hex().length(24).required(),
}).unknown(false);

// Product review route params validation
export const productReviewParamsSchema = Joi.object({
    id: Joi.string().hex().length(24).required(),
    rid: Joi.string().hex().length(24).required(),
}).unknown(false);
