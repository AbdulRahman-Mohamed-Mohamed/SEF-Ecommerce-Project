import { randomInt, randomBytes } from "node:crypto";
import bcryptjs from "bcryptjs";

import User from "../models/User.model.js";
import OTP from "../models/Otp.model.js";
import sendEmail from "../utils/sendEmail.js";

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const MAX_ATTEMPTS_MESSAGE =
    "Maximum OTP attempts reached. Please request a new OTP.";

// Check if the OTP was sent less than 60 seconds ago
const isResendCooldownActive = (existingOtp, now) => {
    if (!existingOtp?.lastSentAt) {
        return false;
    }

    const elapsedTime = now.getTime() - existingOtp.lastSentAt.getTime();

    return elapsedTime < OTP_RESEND_COOLDOWN_MS;
};

// Replace the existing OTP atomically, or create a new one.
// Returns null if another request created or updated the OTP first,
// so each caller can decide how to respond.
const saveOtpRecord = async ({
    existingOtp,
    email,
    purpose,
    hashedOtp,
    expiresAt,
    userData,
    now,
}) => {
    if (existingOtp) {
        return OTP.findOneAndUpdate(
            {
                _id: existingOtp._id,
                email,
                purpose,
                lastSentAt: existingOtp.lastSentAt,
            },
            {
                $set: {
                    otp: hashedOtp,
                    expiresAt,
                    userData,
                    attempts: 0,
                    lastSentAt: now,
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            },
        );
    }

    try {
        return await OTP.create({
            email,
            purpose,
            otp: hashedOtp,
            expiresAt,
            userData,
            attempts: 0,
            lastSentAt: now,
        });
    } catch (error) {
        // Duplicate key: another request created the OTP first
        if (error.code === 11000) {
            return null;
        }

        throw error;
    }
};

// Reject expired OTPs (and delete them) or OTPs with too many attempts.
// Returns { status, message } when the OTP cannot be used, otherwise null.
const getOtpStateError = async (otpRecord) => {
    // Check OTP expiration
    if (otpRecord.expiresAt <= new Date()) {
        await OTP.deleteOne({
            _id: otpRecord._id,
            otp: otpRecord.otp,
        });

        return {
            status: 400,
            message: "OTP has expired. Please request a new one.",
        };
    }

    // Check maximum attempts
    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
        return {
            status: 429,
            message: MAX_ATTEMPTS_MESSAGE,
        };
    }

    return null;
};

// Atomically count a failed attempt for this exact OTP version.
// Returns null if the OTP changed, expired, or reached the attempt limit.
const incrementOtpAttempts = (otpRecord, purpose) =>
    OTP.findOneAndUpdate(
        {
            _id: otpRecord._id,
            otp: otpRecord.otp,
            purpose,
            attempts: { $lt: MAX_OTP_ATTEMPTS },
            expiresAt: { $gt: new Date() },
        },
        {
            $inc: { attempts: 1 },
        },
        {
            returnDocument: "after",
        },
    );

// Send registration OTP
export const sendRegisterOtp = async (req, res) => {
    try {
        const { username, email, password } = req.body;

        const user = await User.findOne({ email });

        // Reject registration if the email already exists
        if (user) {
            return res.status(409).json({
                message: "This email is already registered",
            });
        }

        // Check 60s resend cooldown
        const now = new Date();

        const existingOtp = await OTP.findOne({
            email,
            purpose: "registration",
        });

        if (isResendCooldownActive(existingOtp, now)) {
            return res.status(429).json({
                message:
                    "Please wait 60 seconds before requesting another OTP.",
            });
        }

        const otp = randomInt(100000, 1000000).toString();

        const hashedOtp = await bcryptjs.hash(otp, 10);

        // Hash password before storing temporary registration data
        const hashedPassword = await bcryptjs.hash(password, 10);

        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

        const otpRecord = await saveOtpRecord({
            existingOtp,
            email,
            purpose: "registration",
            hashedOtp,
            expiresAt,
            userData: {
                username,
                email,
                hashedPassword,
            },
            now,
        });

        // Another request already sent or created an OTP at the same time
        if (!otpRecord) {
            return res.status(429).json({
                message:
                    "Please wait 60 seconds before requesting another OTP.",
            });
        }

        // Send OTP email
        try {
            await sendEmail({
                to: email,
                subject: "Email Verification - SEF Ecommerce",
                html: `
                    <div style="font-family: Arial, sans-serif;">
                        <h2>Welcome to SEF Ecommerce!</h2>
                        <p>Your email verification code is:</p>
                        <h1 style="letter-spacing: 5px;">${otp}</h1>
                        <p>This code expires in 10 minutes.</p>
                        <p>Please do not share this code with anyone.</p>
                    </div>
                `,
            });
        } catch (emailError) {
            console.error("Email sending failed:", emailError);

            // Delete only this OTP version if it has not been updated
            await OTP.deleteOne({
                _id: otpRecord._id,
                otp: hashedOtp,
            });

            return res.status(500).json({
                message: "Failed to send verification email",
            });
        }

        return res.status(200).json({
            message: "OTP sent successfully. Please check your email.",
        });
    } catch (error) {
        console.error("Register OTP Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This email is already registered",
            });
        }

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};

// Verify registration OTP
export const verifyRegisterOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        const otpRecord = await OTP.findOne({
            email,
            purpose: "registration",
        });

        // Check if OTP exists
        if (!otpRecord) {
            return res.status(404).json({
                message: "OTP not found or expired",
            });
        }

        // Check OTP expiration and maximum attempts
        const otpStateError = await getOtpStateError(otpRecord);

        if (otpStateError) {
            return res.status(otpStateError.status).json({
                message: otpStateError.message,
            });
        }

        // Compare submitted OTP with hashed OTP
        const isOtpValid = await bcryptjs.compare(otp, otpRecord.otp);

        // Handle incorrect OTP atomically
        if (!isOtpValid) {
            const updatedOtp = await incrementOtpAttempts(
                otpRecord,
                "registration",
            );

            // OTP changed, expired, or attempts already reached
            if (!updatedOtp) {
                return res.status(429).json({
                    message:
                        "Maximum OTP attempts reached or OTP is no longer valid.",
                });
            }

            if (updatedOtp.attempts >= MAX_OTP_ATTEMPTS) {
                return res.status(429).json({
                    message: MAX_ATTEMPTS_MESSAGE,
                });
            }

            return res.status(400).json({
                message: "Invalid OTP",
            });
        }

        // Check registration data
        const userData = otpRecord.userData;

        if (!userData || !userData.username || !userData.hashedPassword) {
            return res.status(400).json({
                message: "Registration data is missing. Please register again.",
            });
        }

        // Check if the email is already registered
        const user = await User.findOne({ email });

        if (user) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                otp: otpRecord.otp,
                purpose: "registration",
            });

            return res.status(409).json({
                message: "This email is already registered",
            });
        }

        // Create new user and consume OTP in one transaction
        const session = await OTP.db.startSession();

        let newUser;

        try {
            await session.withTransaction(async () => {
                // Atomically consume OTP
                const consumedOtp = await OTP.findOneAndDelete(
                    {
                        _id: otpRecord._id,
                        otp: otpRecord.otp,
                        purpose: "registration",
                        attempts: { $lt: MAX_OTP_ATTEMPTS },
                        expiresAt: { $gt: new Date() },
                    },
                    { session },
                );

                if (!consumedOtp) {
                    const error = new Error(
                        "OTP is invalid, expired, or already used.",
                    );

                    error.code = "OTP_INVALID";
                    throw error;
                }

                // Create new user
                newUser = new User({
                    username: userData.username,
                    email,
                    password: userData.hashedPassword,
                    isVerified: true,
                });

                // Password is already hashed
                newUser.$locals.passwordAlreadyHashed = true;

                await newUser.save({ session });
            });
        } finally {
            await session.endSession();
        }

        return res.status(201).json({
            message: "Email verified and account created successfully",
            user: {
                id: newUser._id,
                username: newUser.username,
                email: newUser.email,
                role: newUser.role,
                isVerified: newUser.isVerified,
            },
        });
    } catch (error) {
        console.error("Verify Register OTP Error:", error);

        if (error.code === "OTP_INVALID") {
            return res.status(400).json({
                message: "OTP is invalid, expired, or already used.",
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                message: "This email is already registered",
            });
        }

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};

// Send Forgot Password OTP
export const sendForgotPasswordOtp = async (req, res) => {
    try {
        const email = req.body.email.trim().toLowerCase();

        const user = await User.findOne({ email });

        const genericResponse = {
            message:
                "If the email is registered, a password reset OTP will be sent.",
        };

        // Avoid revealing whether an email is registered
        if (!user) {
            return res.status(200).json(genericResponse);
        }

        const now = new Date();

        const existingOtp = await OTP.findOne({
            email,
            purpose: "password-reset",
        });

        // Check resend cooldown
        if (isResendCooldownActive(existingOtp, now)) {
            return res.status(200).json(genericResponse);
        }

        const otp = randomInt(100000, 1000000).toString();
        const hashedOtp = await bcryptjs.hash(otp, 10);
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

        const otpRecord = await saveOtpRecord({
            existingOtp,
            email,
            purpose: "password-reset",
            hashedOtp,
            expiresAt,
            userData: null,
            now,
        });

        // Another request already sent or created an OTP at the same time
        if (!otpRecord) {
            return res.status(200).json(genericResponse);
        }

        // Send password reset OTP email
        try {
            await sendEmail({
                to: email,
                subject: "Password Reset OTP - SEF Ecommerce",
                html: `
                    <div style="font-family: Arial, sans-serif;">
                        <h2>Password Reset Request</h2>
                        <p>Your password reset code is:</p>
                        <h1 style="letter-spacing: 5px;">${otp}</h1>
                        <p>This code expires in 10 minutes.</p>
                        <p>If you did not request this code, please ignore this email.</p>
                        <p>Please do not share this code with anyone.</p>
                    </div>
                `,
            });
        } catch (emailError) {
            console.error("Forgot Password Email Error:", emailError);

            await OTP.deleteOne({
                _id: otpRecord._id,
                otp: hashedOtp,
            });

            return res.status(200).json(genericResponse);
        }

        return res.status(200).json(genericResponse);
    } catch (error) {
        console.error("Send Forgot Password OTP Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};

// Verify Forgot Password OTP
export const verifyForgotPasswordOtp = async (req, res) => {
    try {
        const email = req.body.email.trim().toLowerCase();
        const { otp } = req.body;

        const otpRecord = await OTP.findOne({
            email,
            purpose: "password-reset",
        });

        if (!otpRecord) {
            return res.status(404).json({
                message: "OTP not found or expired.",
            });
        }

        const otpStateError = await getOtpStateError(otpRecord);

        if (otpStateError) {
            return res.status(otpStateError.status).json({
                message: otpStateError.message,
            });
        }

        const isOtpValid = await bcryptjs.compare(otp, otpRecord.otp);

        if (!isOtpValid) {
            const updatedOtp = await incrementOtpAttempts(
                otpRecord,
                "password-reset",
            );

            if (!updatedOtp) {
                return res.status(429).json({
                    message: "OTP is no longer valid.",
                });
            }

            if (updatedOtp.attempts >= MAX_OTP_ATTEMPTS) {
                return res.status(429).json({
                    message: MAX_ATTEMPTS_MESSAGE,
                });
            }

            return res.status(400).json({
                message: "Invalid OTP.",
            });
        }

        // Generate a temporary password reset token
        const resetToken = randomBytes(32).toString("hex");
        const hashedResetToken = await bcryptjs.hash(resetToken, 10);

        const resetTokenExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

        // Replace OTP with the hashed reset token
        const updatedOtp = await OTP.findOneAndUpdate(
            {
                _id: otpRecord._id,
                otp: otpRecord.otp,
                purpose: "password-reset",
                attempts: { $lt: MAX_OTP_ATTEMPTS },
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    otp: hashedResetToken,
                    expiresAt: resetTokenExpiresAt,
                    attempts: 0,
                },
            },
            {
                returnDocument: "after",
            },
        );

        if (!updatedOtp) {
            return res.status(400).json({
                message: "OTP is no longer valid. Please try again.",
            });
        }

        return res.status(200).json({
            message: "OTP verified successfully.",
            resetToken,
            expiresIn: 300,
        });
    } catch (error) {
        console.error("Verify Forgot Password OTP Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};

// Reset Password
export const resetPassword = async (req, res) => {
    try {
        const email = req.body.email.trim().toLowerCase();
        const { resetToken, newPassword } = req.body;

        const otpRecord = await OTP.findOne({
            email,
            purpose: "password-reset",
        });

        if (!otpRecord || otpRecord.expiresAt <= new Date()) {
            return res.status(400).json({
                message: "Invalid or expired password reset token.",
            });
        }

        // Verify temporary reset token
        const isTokenValid = await bcryptjs.compare(resetToken, otpRecord.otp);

        if (!isTokenValid) {
            return res.status(400).json({
                message: "Invalid or expired password reset token.",
            });
        }

        const session = await User.db.startSession();

        try {
            await session.withTransaction(async () => {
                // Consume reset token atomically
                const consumedOtp = await OTP.findOneAndDelete(
                    {
                        _id: otpRecord._id,
                        email,
                        purpose: "password-reset",
                        otp: otpRecord.otp,
                        expiresAt: { $gt: new Date() },
                    },
                    { session },
                );

                if (!consumedOtp) {
                    const error = new Error("RESET_TOKEN_INVALID");
                    error.code = "RESET_TOKEN_INVALID";
                    throw error;
                }

                const user = await User.findOne({
                    email,
                }).session(session);

                if (!user) {
                    const error = new Error("USER_NOT_FOUND");
                    error.code = "USER_NOT_FOUND";
                    throw error;
                }

                // Password will be hashed by the User pre-save hook
                user.password = newPassword;

                // Invalidate existing login tokens
                user.tokenVersion = (user.tokenVersion || 0) + 1;

                await user.save({ session });
            });
        } finally {
            await session.endSession();
        }

        return res.status(200).json({
            message: "Password reset successfully. Please login again.",
        });
    } catch (error) {
        console.error("Reset Password Error:", error);

        if (
            error.code === "RESET_TOKEN_INVALID" ||
            error.code === "USER_NOT_FOUND"
        ) {
            return res.status(400).json({
                message: "Invalid or expired password reset token.",
            });
        }

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};
