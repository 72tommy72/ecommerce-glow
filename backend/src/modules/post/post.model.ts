import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";
import type { StoredImage } from "../../shared/types.js";

export const POST_STATUS = {
    DRAFT: "draft",
    PUBLISHED: "published",
} as const;

export type PostStatus = (typeof POST_STATUS)[keyof typeof POST_STATUS];

export interface IPost {
    _id: Types.ObjectId;
    title: string;
    /** Addressed by slug rather than id, so urls stay readable. */
    slug: string;
    /** Short summary shown on the index; falls back to the opening of the body. */
    excerpt: string;
    content: string;
    coverImage?: StoredImage;
    status: PostStatus;
    /** Set the first time a post moves to `published`. */
    publishedAt?: Date;
    createdBy: Types.ObjectId;
    updatedBy?: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type PostDocument = HydratedDocument<IPost>;

export const postSchema = new Schema<IPost>(
    {
        title: { type: String, required: true, minLength: 3, maxLength: 120, trim: true },
        slug: { type: String, required: true, unique: true },
        excerpt: { type: String, required: true, maxLength: 300, trim: true },
        content: { type: String, required: true },
        coverImage: {
            url: { type: String },
            id: { type: String },
        },
        status: {
            type: String,
            enum: Object.values(POST_STATUS),
            default: POST_STATUS.DRAFT,
        },
        publishedAt: { type: Date },
        createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

// The index lists published posts newest first, which is every public request.
postSchema.index({ status: 1, publishedAt: -1 });

export const Post = (mongoose.models.Post as Model<IPost>) ?? model<IPost>("Post", postSchema);
