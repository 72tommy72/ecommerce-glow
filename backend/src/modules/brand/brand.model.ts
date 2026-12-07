import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";
import type { StoredImage } from "../../shared/types.js";

export interface IBrand {
    _id: Types.ObjectId;
    name: string;
    /** SEO friendly identifier, e.g. "apple". */
    slug: string;
    image: StoredImage;
    categoryId?: Types.ObjectId;
    createdBy: Types.ObjectId;
    updatedBy?: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type BrandDocument = HydratedDocument<IBrand>;

export const brandSchema = new Schema<IBrand>(
    {
        name: { type: String, required: true },
        slug: { type: String, required: true, unique: true },
        image: {
            url: { type: String, required: true },
            id: { type: String, required: true },
        },
        /** Renamed from `brandId`: it points at a Category. */
        categoryId: { type: Schema.Types.ObjectId, ref: "Category" },
        createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

export const Brand =
    (mongoose.models.Brand as Model<IBrand>) ?? model<IBrand>("Brand", brandSchema);
