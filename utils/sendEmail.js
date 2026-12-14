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
                    <strong>Order ID:</strong> ${orderId}
                </p>

                <p>
                    <strong>New Status:</strong> ${readableStatus}
                </p>

                <p>
                    Thank you for shopping with us.
                </p>

                <p>SEF Ecommerce Team</p>
            </div>
        `,
    });
};

export default sendEmail;
