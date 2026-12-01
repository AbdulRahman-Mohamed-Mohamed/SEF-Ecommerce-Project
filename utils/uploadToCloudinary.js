
import cloudinary from "../config/cloudinary.js";

const uploadToCloudinary = async (fileBuffer) => {
    if (!Buffer.isBuffer(fileBuffer)) {
    throw new TypeError("A valid image Buffer is required");
    }

    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "products",
                resource_type: "image",
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve({
                    public_id: result.public_id,
                    url: result.secure_url,
                });
            }
        );

        uploadStream.end(fileBuffer);
    });
};

export default uploadToCloudinary;
