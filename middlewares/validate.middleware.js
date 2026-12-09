const validate = (schema, property = "body") => {
    return (req, res, next) => {
        const { error, value } = schema.validate(req[property], {
            abortEarly: false,
            stripUnknown: false,
        });

        if (error) {
            return res.status(400).json({
                message: "Validation failed",
                errors: error.details.map((detail) => detail.message),
            });
        }

        if (property === "query") {
            req.validated = req.validated || {};
            req.validated.query = value;
        } else {
            req[property] = value;
        }

        next();
    };
};

export default validate;
