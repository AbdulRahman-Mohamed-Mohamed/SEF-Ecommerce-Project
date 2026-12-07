
import Joi from "joi";

// Validation for sending registration OTP
export const sendRegisterOtpSchema = Joi.object({
    username: Joi.string().trim().required(),

    email: Joi.string().trim().lowercase().email().required(),

    password: Joi.string().min(15).max(72, "utf8").required(),
}).unknown(false);

// Validation for verifying registration OTP
export const verifyRegisterOtpSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),

    otp: Joi.string().length(6).pattern(/^\d{6}$/).required(),
}).unknown(false);

// Validation for login
export const loginSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),

    password: Joi.string().min(1).max(72, "utf8").required(),
}).unknown(false);

// Validation for sending forgot password OTP
export const sendForgotPasswordOtpSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),
}).unknown(false);

// Validation for verifying forgot password OTP
export const verifyForgotPasswordOtpSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),

    otp: Joi.string().length(6).pattern(/^\d{6}$/).required(),
}).unknown(false);

// Validation for resetting password
export const resetPasswordSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required(),

    resetToken: Joi.string().required(),

    newPassword: Joi.string().min(15).max(72, "utf8").required(),

    confirmPassword: Joi.string()
        .valid(Joi.ref("newPassword"))
        .required()
        .messages({
            "any.only": "Passwords do not match",
        }),
}).unknown(false);

// Validation for changing password
export const changePasswordSchema = Joi.object({
    currentPassword: Joi.string().min(1).max(72, "utf8").required(),

    newPassword: Joi.string().min(15).max(72, "utf8")
        .invalid(Joi.ref("currentPassword"))
        .required(),

    confirmPassword: Joi.string()
        .valid(Joi.ref("newPassword"))
        .required()
        .messages({
            "any.only": "Passwords do not match",
        }),
}).unknown(false);
