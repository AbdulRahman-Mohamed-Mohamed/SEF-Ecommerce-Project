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

// Order status values from Order model
const orderStatuses = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
];

// Validate date range
const validateDateRange = (value, helpers) => {
    const { startDate, endDate } = value;

    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
        return helpers.error("any.invalid");
    }

    return value;
};

// Admin orders query validation
export const adminOrdersQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),

    limit: Joi.number().integer().min(1).max(100).default(10),

    status: Joi.string().valid(...orderStatuses),

    paymentMethod: Joi.string().valid("cash"),

    startDate: Joi.date().iso(),

    endDate: Joi.date().iso(),

    sort: Joi.string().valid("newest", "oldest").default("newest"),
})
    .custom(validateDateRange)
    .unknown(false);

// Update order status validation
export const updateOrderStatusSchema = Joi.object({
    status: Joi.string()
        .valid(...orderStatuses)
        .required(),
}).unknown(false);
