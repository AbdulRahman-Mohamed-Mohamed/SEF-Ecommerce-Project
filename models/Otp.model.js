

import { model, Schema } from "mongoose";

// Create OTP Schema
const otpSchema = new Schema(
    {
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },
        purpose: {
            type: String,
            required: true,
            enum: ["registration", "forgot-password"],
        },
        otp: {
            type: String,
            required: true,
        },
        attempts: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Attempts must be an integer",
            },
        },
        lastSentAt: {
            type: Date,
            default: null,
        },
        expiresAt: {
            type: Date,
            required: true,
            expires: 0,
        },
        userData: {
            type: Object,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Unique OTP for each email and purpose
otpSchema.index(
    { email: 1, purpose: 1 },
    { unique: true }
);

// Create OTP Model
const OTP = model("OTP", otpSchema);

export default OTP;
