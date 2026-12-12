import Joi from "joi";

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
