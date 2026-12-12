import Joi from "joi";

// Validation for adding a product to cart
export const addToCartSchema = Joi.object({
    productId: Joi.string().hex().length(24).required(),
    quantity: Joi.number().integer().min(1).default(1),
}).unknown(false);

// Validation for updating cart item quantity
export const updateCartItemSchema = Joi.object({
    productId: Joi.string().hex().length(24).required(),
    quantity: Joi.number().integer().min(1).required(),
}).unknown(false);

// Validation for applying coupon
export const applyCouponSchema = Joi.object({
    code: Joi.string().trim().uppercase().required(),
}).unknown(false);

// Validation for removing cart item
export const removeCartItemSchema = Joi.object({
    productId: Joi.string().hex().length(24).required(),
}).unknown(false);


// Validation for admin carts pagination
export const adminCartsPaginationSchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
}).unknown(false);
