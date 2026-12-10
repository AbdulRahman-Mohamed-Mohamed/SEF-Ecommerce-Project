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
    jsonArraySchema
);


export const createProductSchema = Joi.object({
    name: Joi.string()
        .max(200)
        .required(),

    shortDescription: Joi.string()
        .max(500)
        .required(),

    description: Joi.string()
        .required(),

    price: Joi.number()
        .min(0)
        .required(),

    discountPrice: Joi.number()
        .min(0)
        .less(Joi.ref("price"))
        .allow(null),

    stock: Joi.number()
        .integer()
        .min(0)
        .required(),

    sku: Joi.string(),

    category: Joi.string()
        .lowercase()
        .required(),

    subcategory: Joi.string(),

    brand: Joi.string(),
    tags: stringArraySchema,

    featured: Joi.boolean(),

    isActive: Joi.boolean(),
});

export const updateProductSchema = Joi.object({
    name: Joi.string()
        .max(200),

    shortDescription: Joi.string()
        .max(500),

    description: Joi.string(),

    price: Joi.number()
        .min(0),

    discountPrice: Joi.number()
        .min(0)
        .when("price", {
            is: Joi.exist(),
            then: Joi.number().less(Joi.ref("price")),
        })
        .allow(null),

    stock: Joi.number()
        .integer()
        .min(0),

    sku: Joi.string(),

    category: Joi.string()
        .lowercase(),

    subcategory: Joi.string(),

    brand: Joi.string(),

    tags: stringArraySchema,

    featured: Joi.boolean(),

    isActive: Joi.boolean(),
    imagesToDelete: stringArraySchema,
})