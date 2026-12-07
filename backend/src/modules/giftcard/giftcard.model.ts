import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * Gift cards are bearer instruments: whoever knows the code can spend it.
 *
 * The code is therefore stored hashed and shown exactly once, at creation. A
 * leaked database should not be spendable.
 */
export interface IGiftCard {
    _id: Types.ObjectId;
    /** SHA-256 of the code. The plaintext is never persisted. */
    codeHash: string;
    /** Last four characters, so staff can identify a card without holding it. */
    last4: string;
    initialAmount: number;
    currency: string;
    issuedTo?: Types.ObjectId;
    issuedBy?: Types.ObjectId;
    expiresAt?: Date;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface IGiftCardTransaction {
    _id: Types.ObjectId;
    giftCard: Types.ObjectId;
    /** Signed minor units: the issue is positive, redemptions negative. */
    amount: number;
    user?: Types.ObjectId;
    orderId?: Types.ObjectId;
    createdAt: Date;
}

export type GiftCardDocument = HydratedDocument<IGiftCard>;
export type GiftCardTransactionDocument = HydratedDocument<IGiftCardTransaction>;

const giftCardSchema = new Schema<IGiftCard>(
    {
        codeHash: { type: String, required: true, unique: true },
        last4: { type: String, required: true },
        initialAmount: { type: Number, required: true, min: 1 },
        currency: { type: String, required: true, default: "EGP", uppercase: true },
        issuedTo: { type: Schema.Types.ObjectId, ref: "User" },
        issuedBy: { type: Schema.Types.ObjectId, ref: "User" },
        expiresAt: { type: Date },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

const giftCardTransactionSchema = new Schema<IGiftCardTransaction>(
    {
        giftCard: { type: Schema.Types.ObjectId, ref: "GiftCard", required: true },
        amount: { type: Number, required: true },
        user: { type: Schema.Types.ObjectId, ref: "User" },
        orderId: { type: Schema.Types.ObjectId, ref: "Order" },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

giftCardTransactionSchema.index({ giftCard: 1, createdAt: -1 });

export const GiftCard =
    (mongoose.models.GiftCard as Model<IGiftCard>) ?? model<IGiftCard>("GiftCard", giftCardSchema);
export const GiftCardTransaction =
    (mongoose.models.GiftCardTransaction as Model<IGiftCardTransaction>) ??
    model<IGiftCardTransaction>("GiftCardTransaction", giftCardTransactionSchema);
