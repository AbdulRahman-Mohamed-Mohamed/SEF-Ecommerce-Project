
import Joi from "joi";

// validation for productIdSchema
export const productIdSchema = Joi.object({
    productId: Joi.string().length(24).hex().required(),
}).unknown(false);

// validation for wishlistPaginationSchema
export const wishlistPaginationSchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
}).unknown(false);
