import Joi from "joi";

// create order schema
export const createOrderSchema = Joi.object({
    shippingAddress: Joi.object({
        fullName: Joi.string().trim().min(1).required(),
        phone: Joi.string().trim().min(1).required(),
        country: Joi.string().trim().min(1).required(),
        city: Joi.string().trim().min(1).required(),
        address: Joi.string().trim().min(1).required(),
        postalCode: Joi.string().trim().min(1).required(),
    })
        .required()
        .unknown(false),

    customerNote: Joi.string().max(1000).optional(),
}).unknown(false);

// cancel order schema
export const cancelOrderSchema = Joi.object({
    id: Joi.string().length(24).hex().required(),
}).unknown(false);

// My orders query validation
export const myOrdersQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    status: Joi.string().valid(
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "returned",
    ),
}).unknown(false);

// Order ID validation
export const orderIdSchema = Joi.object({
    id: Joi.string().length(24).hex().required(),
}).unknown(false);
