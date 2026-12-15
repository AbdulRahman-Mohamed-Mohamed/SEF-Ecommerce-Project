import Joi from "joi";

// Address validation
export const addressSchema = Joi.object({
    country: Joi.string().trim().max(100).allow(""),
    city: Joi.string().trim().max(100).allow(""),
    street: Joi.string().trim().max(200).allow(""),
    building: Joi.string().trim().max(100).allow(""),
    postalCode: Joi.string().trim().max(20).allow(""),
    defaultAddress: Joi.boolean(),
}).unknown(false);

// Update profile validation
export const updateProfileSchema = Joi.object({
    username: Joi.string().trim().min(2).max(50),

    phone: Joi.string()
        .trim()
        .pattern(/^[+0-9\s()-]*$/)
        .max(20)
        .allow(""),

    avatar: Joi.string().trim().uri().max(500).allow(""),

    addresses: Joi.array().items(addressSchema).max(10),
})
    .min(1)
    .unknown(false);

// Admin: Create user validation
export const adminCreateUserSchema = Joi.object({
    username: Joi.string().trim().min(2).max(50).required(),

    email: Joi.string().trim().lowercase().email().required(),

    password: Joi.string().min(15).max(72, "utf8").required(),

    phone: Joi.string()
        .trim()
        .pattern(/^[+0-9\s()-]*$/)
        .max(20)
        .allow(""),

    avatar: Joi.string().trim().uri().max(500).allow(""),

    role: Joi.string().valid("admin", "customer").default("customer"),

    addresses: Joi.array().items(addressSchema).max(10),
}).unknown(false);

// Admin: Update user validation
export const adminUpdateUserSchema = Joi.object({
    username: Joi.string().trim().min(2).max(50),

    email: Joi.string().trim().lowercase().email(),

    phone: Joi.string()
        .trim()
        .pattern(/^[+0-9\s()-]*$/)
        .max(20)
        .allow(""),

    avatar: Joi.string().trim().uri().max(500).allow(""),

    role: Joi.string().valid("admin", "customer"),

    addresses: Joi.array().items(addressSchema).max(10),

    isVerified: Joi.boolean(),
})
    .min(1)
    .unknown(false);

// Admin: Get all users query validation
export const adminUsersQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),

    limit: Joi.number().integer().min(1).max(100).default(10),

    role: Joi.string().valid("admin", "customer"),
}).unknown(false);

// User ID validation
export const userIdSchema = Joi.object({
    id: Joi.string().length(24).hex().required(),
}).unknown(false);
