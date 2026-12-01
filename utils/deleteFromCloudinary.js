
import cloudinary from "../config/cloudinary.js";

const deleteFromCloudinary = async (publicId) => {
    try {
        if (typeof publicId !== "string" || !publicId.trim()) {
            throw new Error("A valid image public_id is required");
        }

        const result = await cloudinary.uploader.destroy(publicId, {
            resource_type: "image",
        });

        if (result.result !== "ok") {
            throw new Error(
                `Failed to delete image: ${result.result}`
            );
        }

        return result;
    } catch (error) {
        throw new Error(
            `Cloudinary deletion error: ${error.message}`,
            { cause: error }
        );
    }
};

export default deleteFromCloudinary;
