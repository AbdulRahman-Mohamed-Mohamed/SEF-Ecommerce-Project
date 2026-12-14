import { model, Schema } from "mongoose";

const wishlistSchema = new Schema(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },
        products: [
            {
                type: Schema.Types.ObjectId,
                ref: "Product",
            },
        ],
    },
    {
        timestamps: true,
    },
);

wishlistSchema.pre(["find", "findOne"], function () {
    this.populate("products", "name images price averageRating");
});

const Wishlist = model("Wishlist", wishlistSchema);

export default Wishlist;
