import multer from "multer";

export default function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    let statusCode = err.statusCode || err.status || 500;
    let message = err.message || "Internal Server Error";

    // Handle Multer errors
    if (err instanceof multer.MulterError) {
        switch (err.code) {
            case "LIMIT_FILE_SIZE":
                statusCode = 413;
                message = "Uploaded file exceeds the maximum allowed size";
                break;

            case "LIMIT_FILE_COUNT":
                statusCode = 400;
                message = "Too many files uploaded";
                break;

            case "LIMIT_UNEXPECTED_FILE":
                statusCode = 400;
                message = "Unexpected file field or too many files";
                break;

            default:
                statusCode = 400;
                message = "Invalid file upload";
        }
    }

    // Handle unexpected errors safely
    if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) {
        statusCode = 500;
    }

    if (statusCode >= 500) {
        console.error(err);
        message = "Internal Server Error";
    }

    return res.status(statusCode).json({
        message,
    });
}
