
import express from "express";

import {
    sendRegisterOtp,
    verifyRegisterOtp,
    sendForgotPasswordOtp,
    verifyForgotPasswordOtp,
    resetPassword,
} from "../controllers/auth.controller.js";

import login from "../controllers/auth.login.controller.js";

import {
    logout,
    changePassword,
} from "../controllers/auth.login.controller.js";

import {
    protect,
} from "../middlewares/auth.middleware.js";

import validate from "../middlewares/validate.middleware.js";

import {
    sendRegisterOtpSchema,
    verifyRegisterOtpSchema,
    loginSchema,
    sendForgotPasswordOtpSchema,
    verifyForgotPasswordOtpSchema,
    resetPasswordSchema,
    changePasswordSchema,
} from "../validation/auth.validation.js";

import {
    sendOtpLimiter,
    verifyOtpLimiter,
    loginLimiter,
    forgotPasswordOtpLimiter,
    forgotPasswordVerifyLimiter,
    resetPasswordLimiter,
    changePasswordLimiter,
} from "../middlewares/rateLimiter.middleware.js";

const router = express.Router();

// Registration
router.post(
    "/register/send-otp",
    sendOtpLimiter,
    validate(sendRegisterOtpSchema),
    sendRegisterOtp
);

router.post(
    "/verify-otp",
    verifyOtpLimiter,
    validate(verifyRegisterOtpSchema),
    verifyRegisterOtp
);

// Login
router.post(
    "/login",
    loginLimiter,
    validate(loginSchema),
    login
);

// Logout
router.post(
    "/logout",
    protect,
    logout
);

// Change password
router.patch(
    "/change-password",
    protect,
    changePasswordLimiter,
    validate(changePasswordSchema),
    changePassword
);

// Forgot password
router.post(
    "/forgot-password/send-otp",
    forgotPasswordOtpLimiter,
    validate(sendForgotPasswordOtpSchema),
    sendForgotPasswordOtp
);

router.post(
    "/forgot-password/verify-otp",
    forgotPasswordVerifyLimiter,
    validate(verifyForgotPasswordOtpSchema),
    verifyForgotPasswordOtp
);

router.post(
    "/forgot-password/reset",
    resetPasswordLimiter,
    validate(resetPasswordSchema),
    resetPassword
);

export default router;
