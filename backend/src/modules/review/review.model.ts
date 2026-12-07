import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

export const REVIEW_RATING = { MIN: 1, MAX: 5 } as const;

export interface IReview {
    _id: Types.ObjectId;
    productId: Types.ObjectId;
    userId: Types.ObjectId;
    rating: number;
    comment?: string;
    /** True when the reviewer actually ordered this product before. */
    isVerifiedPurchase: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type ReviewDocument = HydratedDocument<IReview>;

export const reviewSchema = new Schema<IReview>(
    {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        rating: {
            type: Number,
            required: true,
            min: REVIEW_RATING.MIN,
            max: REVIEW_RATING.MAX,
        },
        comment: { type: String, trim: true, maxLength: 500 },
        isVerifiedPurchase: { type: Boolean, default: false },
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

/** One review per user per product. */
reviewSchema.index({ productId: 1, userId: 1 }, { unique: true });

export const Review =
    (mongoose.models.Review as Model<IReview>) ?? model<IReview>("Review", reviewSchema);
