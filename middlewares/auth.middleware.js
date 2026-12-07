
import jwt from "jsonwebtoken";
import User from "../models/User.model.js";
import mongoose from "mongoose";

// Protect function
export async function protect(req, res, next) {
    const authHeader = req.get("authorization");

    if (!authHeader) {
        return res.status(401).json({
            message: "Unauthorized: Token is required",
        });
    }

    const authParts = authHeader.trim().split(/\s+/);

    if (
        authParts.length !== 2 ||
        authParts[0].toLowerCase() !== "bearer" ||
        !authParts[1]
    ) {
        return res.status(401).json({
            message: "Unauthorized: Invalid authorization format",
        });
    }

    const token = authParts[1];

    try {
        const verifiedJwt = jwt.verify(token, process.env.JWT_SECRET);

        if (
            typeof verifiedJwt !== "object" ||
            verifiedJwt === null ||
            Array.isArray(verifiedJwt) ||
            typeof verifiedJwt.sub !== "string" ||
            !mongoose.isValidObjectId(verifiedJwt.sub) ||
            !Number.isInteger(verifiedJwt.tokenVersion) ||
            verifiedJwt.tokenVersion < 0
        ) {
            return res.status(401).json({
                message: "Invalid token payload",
            });
        }

        const user = await User.findById(verifiedJwt.sub);

        if (!user) {
            return res.status(401).json({
                message: "User not found",
            });
        }

        // Check token version
        if (verifiedJwt.tokenVersion !== user.tokenVersion) {
            return res.status(401).json({
                message: "Session expired. Please login again.",
            });
        }

        req.user = user;

        return next();
    } catch (error) {
        if (
            error instanceof jwt.TokenExpiredError ||
            error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.NotBeforeError
        ) {
            return res.status(401).json({
                message: "Invalid or expired token",
            });
        }

        console.error(error);

        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

// Admin only function
export function adminOnly(req, res, next) {
    if (!req.user) {
        return res.status(401).json({
            message: "Unauthorized",
        });
    }

    if (req.user.role !== "admin") {
        return res.status(403).json({
            message: "HTTP 403 Forbidden",
        });
    }

    return next();
}
