
import express from "express";

import {
    sendRegisterOtp,
    verifyRegisterOtp,
} from "../controllers/auth.controller.js";

import validate from "../middlewares/validate.middleware.js";
import login from "../controllers/auth.login.controller.js";

import {
    sendRegisterOtpSchema,
    verifyRegisterOtpSchema,
    loginSchema,
} from "../validation/auth.validation.js";

import {
    sendOtpLimiter,
    verifyOtpLimiter,
    loginLimiter,
} from "../middlewares/rateLimiter.middleware.js";

const router = express.Router();

router.post(
    "/register/send-otp",
    sendOtpLimiter,
    validate(sendRegisterOtpSchema),
    sendRegisterOtp,
);

router.post(
    "/verify-otp",
    verifyOtpLimiter,
    validate(verifyRegisterOtpSchema),
    verifyRegisterOtp,
);

router.post(
    "/login",
    loginLimiter,
    validate(loginSchema),
    login
);

export default router;
