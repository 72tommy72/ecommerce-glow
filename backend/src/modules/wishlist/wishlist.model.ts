import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

export interface IWishlist {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    products: Types.ObjectId[];
    createdAt: Date;
    updatedAt: Date;
}

export type WishlistDocument = HydratedDocument<IWishlist>;

export const wishlistSchema = new Schema<IWishlist>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        products: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    },
    { timestamps: true, toJSON: { virtuals: true } }
);

export const Wishlist =
    (mongoose.models.Wishlist as Model<IWishlist>) ??
    model<IWishlist>("Wishlist", wishlistSchema);
