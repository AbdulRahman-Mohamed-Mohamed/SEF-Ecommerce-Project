
import Joi from "joi";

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

// Payment status values from Order model
const paymentStatuses = [
    "pending",
    "paid",
    "failed",
    "refunded",
];

// Validate date range
const validateDateRange = (value, helpers) => {
    const { startDate, endDate } = value;

    if (
        startDate &&
        endDate &&
        new Date(startDate) > new Date(endDate)
    ) {
        return helpers.error("any.invalid");
    }

    return value;
};

// Admin orders query validation
export const adminOrdersQuerySchema = Joi.object({
    status: Joi.string().valid(...orderStatuses),

    paymentStatus: Joi.string().valid(...paymentStatuses),

    startDate: Joi.date().iso(),

    endDate: Joi.date().iso(),

    sort: Joi.string().valid(
        "createdAt",
        "-createdAt",
        "totalPrice",
        "-totalPrice"
    ),

    page: Joi.number().integer().min(1),

    limit: Joi.number().integer().min(1).max(100),
})
    .custom(validateDateRange)
    .unknown(false);

// Update order status validation
export const updateOrderStatusSchema = Joi.object({
    status: Joi.string()
        .valid(...orderStatuses)
        .required(),
}).unknown(false);