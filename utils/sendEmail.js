import nodemailer from "nodemailer";

// Escape HTML special characters
const escapeHtml = (value = "") =>
    String(value).replace(
        /[&<>"']/g,
        (char) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[char],
    );

// Create transporter once and reuse it
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: Number(process.env.EMAIL_PORT) === 465,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

// General email function
const sendEmail = ({ to, subject, html }) => {
    return transporter.sendMail({
        from: process.env.EMAIL_USER,
        to,
        subject,
        html,
    });
};

// Format order amounts
const formatPrice = (amount) => `${Number(amount).toFixed(2)} EGP`;

// Send order confirmation email
export const sendOrderConfirmationEmail = ({ to, customerName, order }) => {
    const safeCustomerName = escapeHtml(customerName || "Customer");
    const safeOrderId = escapeHtml(order._id);

    const itemsRows = order.items
        .map(
            (item) => `
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd;">
                        ${escapeHtml(item.name)}
                    </td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">
                        ${item.quantity}
                    </td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right;">
                        ${formatPrice(item.price)}
                    </td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right;">
                        ${formatPrice(item.price * item.quantity)}
                    </td>
                </tr>
            `,
        )
        .join("");

    return sendEmail({
        to,
        subject: "Your Order Has Been Placed Successfully",
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>Order Confirmation</h2>

                <p>Hello ${safeCustomerName},</p>

                <p>
                    Your order has been placed successfully.
                </p>

                <p>
                    <strong>Order ID:</strong> ${safeOrderId}
                </p>

                <h3>Order Items</h3>

                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr>
                            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Product</th>
                            <th style="padding: 8px; border: 1px solid #ddd;">Quantity</th>
                            <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Unit Price</th>
                            <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Total</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${itemsRows}
                    </tbody>
                </table>

                <h3>Price Summary</h3>

                <p>Subtotal: ${formatPrice(order.subtotal)}</p>
                <p>Shipping Fee: ${formatPrice(order.shippingFee)}</p>
                <p>Tax: ${formatPrice(order.tax)}</p>
                <p>Discount: ${formatPrice(order.discount)}</p>

                <h3>Total: ${formatPrice(order.totalPrice)}</h3>

                <p>
                    <strong>Payment Method:</strong>
                    ${escapeHtml(order.paymentMethod)}
                </p>

                <p>
                    <strong>Payment Status:</strong>
                    ${escapeHtml(order.paymentStatus)}
                </p>

                <p>Thank you for shopping with us.</p>

                <p>SEF Ecommerce Team</p>
            </div>
        `,
    });
};

// Send order status update email
export const sendOrderStatusEmail = ({ to, customerName, orderId, status }) => {
    const statusLabels = {
        pending: "Pending",
        confirmed: "Confirmed",
        processing: "Processing",
        shipped: "Shipped",
        delivered: "Delivered",
        cancelled: "Cancelled",
        returned: "Returned",
    };

    const readableStatus = statusLabels[status] || status;
    const safeCustomerName = escapeHtml(customerName || "Customer");
    const safeOrderId = escapeHtml(orderId);

    return sendEmail({
        to,
        subject: "Your Order Status Has Been Updated",
        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>Order Status Update</h2>

                <p>Hello ${safeCustomerName},</p>

                <p>
                    Your order status has been updated successfully.
                </p>

                <p>
                    <strong>Order ID:</strong> ${safeOrderId}
                </p>

                <p>
                    <strong>New Status:</strong> ${escapeHtml(readableStatus)}
                </p>

                <p>Thank you for shopping with us.</p>

                <p>SEF Ecommerce Team</p>
            </div>
        `,
    });
};

export default sendEmail;
