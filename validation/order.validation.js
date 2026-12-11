import Joi from "joi";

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
        "returned"
    ),
}).unknown(false);

// Order ID validation
export const orderIdSchema = Joi.object({
    id: Joi.string().length(24).hex().required(),
}).unknown(false);
