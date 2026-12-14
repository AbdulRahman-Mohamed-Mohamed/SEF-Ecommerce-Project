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
