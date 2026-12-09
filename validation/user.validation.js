import Joi from "joi";

// Address validation
const addressSchema = Joi.object({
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

    avatar: Joi.string()
        .trim()
        .uri()
        .max(500)
        .allow(""),

    addresses: Joi.array()
        .items(addressSchema)
        .max(10),
})
    .min(1)
    .unknown(false);
