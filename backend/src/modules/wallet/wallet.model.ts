import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * Store credit, as a ledger for the same reason as loyalty points — except
 * that this one is real money on the balance sheet, so a drifting counter is
 * a liability rather than an annoyance.
 */
export const WALLET_REASONS = {
    REFUND: "refund",
    GIFT_CARD: "gift_card",
    PURCHASE: "purchase",
    MANUAL_CREDIT: "manual_credit",
    MANUAL_DEBIT: "manual_debit",
} as const;
export type WalletReason = (typeof WALLET_REASONS)[keyof typeof WALLET_REASONS];

export interface IWalletTransaction {
    _id: Types.ObjectId;
    user: Types.ObjectId;
    /** Signed minor units: positive credits, negative spends. */
    amount: number;
    currency: string;
    reason: WalletReason;
    orderId?: Types.ObjectId;
    reference?: string;
    note?: string;
    actorId?: Types.ObjectId;
    createdAt: Date;
}

export type WalletTransactionDocument = HydratedDocument<IWalletTransaction>;

const walletTransactionSchema = new Schema<IWalletTransaction>(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        amount: { type: Number, required: true },
        currency: { type: String, required: true, default: "EGP", uppercase: true },
        reason: { type: String, enum: Object.values(WALLET_REASONS), required: true },
        orderId: { type: Schema.Types.ObjectId, ref: "Order" },
        reference: { type: String },
        note: { type: String, maxLength: 200 },
        actorId: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

walletTransactionSchema.index({ user: 1, createdAt: -1 });
// A reference, when given, may only be credited once — the guard against a
// retried webhook crediting the same refund twice.
walletTransactionSchema.index(
    { reference: 1 },
    { unique: true, partialFilterExpression: { reference: { $exists: true } } }
);

export const WalletTransaction =
    (mongoose.models.WalletTransaction as Model<IWalletTransaction>) ??
    model<IWalletTransaction>("WalletTransaction", walletTransactionSchema);
