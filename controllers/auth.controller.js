
import { randomInt, randomBytes } from "node:crypto";
import bcryptjs from "bcryptjs";

import User from "../models/User.model.js";
import OTP from "../models/Otp.model.js";
import sendEmail from "../utils/sendEmail.js";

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

        if (existingOtp?.lastSentAt) {
            const elapsedTime =
                now.getTime() - existingOtp.lastSentAt.getTime();

            if (elapsedTime < 60 * 1000) {
                return res.status(429).json({
                    message: "Please wait 60 seconds before requesting another OTP.",
                });
            }
        }

        const otp = randomInt(100000, 1000000).toString();

        const hashedOtp = await bcryptjs.hash(otp, 10);

        // Hash password before storing temporary registration data
        const hashedPassword = await bcryptjs.hash(password, 10);

        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        let otpRecord;

        if (existingOtp) {
            otpRecord = await OTP.findOneAndUpdate(
                {
                    _id: existingOtp._id,
                    email,
                    purpose: "registration",
                    lastSentAt: existingOtp.lastSentAt,
                },
                {
                    $set: {
                        otp: hashedOtp,
                        expiresAt,
                        userData: {
                            username,
                            email,
                            hashedPassword,
                        },
                        attempts: 0,
                        lastSentAt: now,
                    },
                },
                {
                    new: true,
                    runValidators: true,
                }
            );

            if (!otpRecord) {
                return res.status(429).json({
                    message: "Please wait 60 seconds before requesting another OTP.",
                });
            }
        } else {
            try {
                otpRecord = await OTP.create({
                    email,
                    purpose: "registration",
                    otp: hashedOtp,
                    expiresAt,
                    userData: {
                        username,
                        email,
                        hashedPassword,
                    },
                    attempts: 0,
                    lastSentAt: now,
                });
            } catch (error) {
                if (error.code === 11000) {
                    return res.status(429).json({
                        message: "Please wait 60 seconds before requesting another OTP.",
                    });
                }

                throw error;
            }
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

        // Check OTP expiration
        if (otpRecord.expiresAt <= new Date()) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                otp: otpRecord.otp,
            });

            return res.status(400).json({
                message: "OTP has expired. Please request a new one.",
            });
        }

        // Check maximum attempts
        if (otpRecord.attempts >= 5) {
            return res.status(429).json({
                message: "Maximum OTP attempts reached. Please request a new OTP.",
            });
        }

        // Compare submitted OTP with hashed OTP
        const isOtpValid = await bcryptjs.compare(
            otp,
            otpRecord.otp
        );

        // Handle incorrect OTP atomically
        if (!isOtpValid) {
            const updatedOtp = await OTP.findOneAndUpdate(
                {
                    _id: otpRecord._id,
                    otp: otpRecord.otp,
                    purpose: "registration",
                    attempts: { $lt: 5 },
                    expiresAt: { $gt: new Date() },
                },
                {
                    $inc: { attempts: 1 },
                },
                {
                    new: true,
                }
            );

            // OTP changed, expired, or attempts already reached
            if (!updatedOtp) {
                return res.status(429).json({
                    message: "Maximum OTP attempts reached or OTP is no longer valid.",
                });
            }

            if (updatedOtp.attempts >= 5) {
                return res.status(429).json({
                    message: "Maximum OTP attempts reached. Please request a new OTP.",
                });
            }

            return res.status(400).json({
                message: "Invalid OTP",
            });
        }

        // Check registration data
        const userData = otpRecord.userData;

        if (
            !userData ||
            !userData.username ||
            !userData.hashedPassword
        ) {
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
                        attempts: { $lt: 5 },
                        expiresAt: { $gt: new Date() },
                    },
                    { session }
                );

                if (!consumedOtp) {
                    const error = new Error(
                        "OTP is invalid, expired, or already used."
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

        // Avoid revealing whether an email is registered
        if (!user) {
            return res.status(200).json({
                message: "If the email is registered, a password reset OTP will be sent.",
            });
        }

        const now = new Date();

        const existingOtp = await OTP.findOne({
            email,
            purpose: "forgot-password",
        });

        // Check resend cooldown
        if (existingOtp?.lastSentAt) {
            const elapsedTime =
                now.getTime() - existingOtp.lastSentAt.getTime();

            if (elapsedTime < 60 * 1000) {
                return res.status(429).json({
                    message: "Please wait 60 seconds before requesting another OTP.",
                });
            }
        }

        const otp = randomInt(100000, 1000000).toString();
        const hashedOtp = await bcryptjs.hash(otp, 10);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        let otpRecord;

        if (existingOtp) {
            otpRecord = await OTP.findOneAndUpdate(
                {
                    _id: existingOtp._id,
                    email,
                    purpose: "forgot-password",
                    lastSentAt: existingOtp.lastSentAt,
                },
                {
                    $set: {
                        otp: hashedOtp,
                        expiresAt,
                        attempts: 0,
                        lastSentAt: now,
                        userData: null,
                    },
                },
                {
                    new: true,
                    runValidators: true,
                }
            );

            if (!otpRecord) {
                return res.status(429).json({
                    message: "Please wait before requesting another OTP.",
                });
            }
        } else {
            try {
                otpRecord = await OTP.create({
                    email,
                    purpose: "forgot-password",
                    otp: hashedOtp,
                    expiresAt,
                    attempts: 0,
                    lastSentAt: now,
                    userData: null,
                });
            } catch (error) {
                if (error.code === 11000) {
                    return res.status(429).json({
                        message: "Please wait before requesting another OTP.",
                    });
                }

                throw error;
            }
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

            return res.status(500).json({
                message: "Failed to send password reset email.",
            });
        }

        return res.status(200).json({
            message: "Password reset OTP sent successfully.",
        });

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
            purpose: "forgot-password",
        });

        if (!otpRecord) {
            return res.status(404).json({
                message: "OTP not found or expired.",
            });
        }

        if (otpRecord.expiresAt <= new Date()) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                otp: otpRecord.otp,
            });

            return res.status(400).json({
                message: "OTP has expired. Please request a new one.",
            });
        }

        if (otpRecord.attempts >= 5) {
            return res.status(429).json({
                message: "Maximum OTP attempts reached. Please request a new OTP.",
            });
        }

        const isOtpValid = await bcryptjs.compare(
            otp,
            otpRecord.otp
        );

        if (!isOtpValid) {
            const updatedOtp = await OTP.findOneAndUpdate(
                {
                    _id: otpRecord._id,
                    otp: otpRecord.otp,
                    purpose: "forgot-password",
                    attempts: { $lt: 5 },
                    expiresAt: { $gt: new Date() },
                },
                {
                    $inc: { attempts: 1 },
                },
                {
                    new: true,
                }
            );

            if (!updatedOtp) {
                return res.status(429).json({
                    message: "OTP is no longer valid.",
                });
            }

            if (updatedOtp.attempts >= 5) {
                return res.status(429).json({
                    message: "Maximum OTP attempts reached. Please request a new OTP.",
                });
            }

            return res.status(400).json({
                message: "Invalid OTP.",
            });
        }

        // Generate a temporary password reset token
        const resetToken = randomBytes(32).toString("hex");
        const hashedResetToken = await bcryptjs.hash(resetToken, 10);

        const resetTokenExpiresAt = new Date(
            Date.now() + 5 * 60 * 1000
        );

        // Replace OTP with the hashed reset token
        const updatedOtp = await OTP.findOneAndUpdate(
            {
                _id: otpRecord._id,
                otp: otpRecord.otp,
                purpose: "forgot-password",
                attempts: { $lt: 5 },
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
                new: true,
            }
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
            purpose: "forgot-password",
        });

        if (!otpRecord || otpRecord.expiresAt <= new Date()) {
            return res.status(400).json({
                message: "Invalid or expired password reset token.",
            });
        }

        // Verify temporary reset token
        const isTokenValid = await bcryptjs.compare(
            resetToken,
            otpRecord.otp
        );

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
                        purpose: "forgot-password",
                        otp: otpRecord.otp,
                        expiresAt: { $gt: new Date() },
                    },
                    { session }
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