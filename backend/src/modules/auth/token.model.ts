import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

export interface IToken {
    _id: Types.ObjectId;
    token: string;
    user?: Types.ObjectId;
    isValid: boolean;
    agent?: string;
    expiredAt?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type TokenDocument = HydratedDocument<IToken>;

export const tokenSchema = new Schema<IToken>(
    {
        token: { type: String, required: true },
        user: { type: Schema.Types.ObjectId, ref: "User" },
        isValid: { type: Boolean, default: true },
        agent: { type: String, required: false },
        expiredAt: { type: String, required: false },
    },
    { timestamps: true }
);

export const Token =
    (mongoose.models.Token as Model<IToken>) ?? model<IToken>("Token", tokenSchema);
