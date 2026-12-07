import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";
import type { StoredImage } from "../../shared/types.js";

export interface ICategory {
    _id: Types.ObjectId;
    name: string;
    /** SEO friendly identifier, e.g. "mobile-phone". */
    slug: string;
    image: StoredImage;
    createdBy: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type CategoryDocument = HydratedDocument<ICategory>;

export const categorySchema = new Schema<ICategory>(
    {
        name: { type: String, required: true },
        slug: { type: String, required: true, unique: true },
        image: {
            url: { type: String, required: true },
            id: { type: String, required: true },
        },
        createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

categorySchema.virtual("subCategory", {
    ref: "SubCategory",
    localField: "_id",
    foreignField: "categoryId",
});

export const Category =
    (mongoose.models.Category as Model<ICategory>) ??
    model<ICategory>("Category", categorySchema);
