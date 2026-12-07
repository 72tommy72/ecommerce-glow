import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";
import type { StoredImage } from "../../shared/types.js";

export interface ISubCategory {
    _id: Types.ObjectId;
    name: string;
    slug: string;
    image: StoredImage;
    categoryId: Types.ObjectId;
    brand?: Types.ObjectId;
    createdBy: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type SubCategoryDocument = HydratedDocument<ISubCategory>;

export const subCategorySchema = new Schema<ISubCategory>(
    {
        name: { type: String, required: true, minLength: 3, maxLength: 30 },
        slug: { type: String, required: true },
        image: {
            id: { type: String, required: true },
            url: { type: String, required: true },
        },
        categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
        brand: { type: Schema.Types.ObjectId, ref: "Brand" },
        createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    },
    { timestamps: true }
);

export const SubCategory =
    (mongoose.models.SubCategory as Model<ISubCategory>) ??
    model<ISubCategory>("SubCategory", subCategorySchema);
