import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * Points are a ledger, not a counter.
 *
 * A mutable balance drifts the first time a write half-fails and then never
 * heals. A sum of immutable rows can always be recomputed, and disagreement
 * between the cached figure and the sum is detectable.
 */
export const LOYALTY_REASONS = {
    ORDER_EARNED: "order_earned",
    ORDER_REVERSED: "order_reversed",
    REDEEMED: "redeemed",
    MANUAL_ADJUSTMENT: "manual_adjustment",
    EXPIRED: "expired",
} as const;
export type LoyaltyReason = (typeof LOYALTY_REASONS)[keyof typeof LOYALTY_REASONS];

export interface ILoyaltyTransaction {
    _id: Types.ObjectId;
    user: Types.ObjectId;
    /** Signed: positive accrues, negative spends. */
    points: number;
    reason: LoyaltyReason;
    orderId?: Types.ObjectId;
    note?: string;
    actorId?: Types.ObjectId;
    createdAt: Date;
}

export type LoyaltyTransactionDocument = HydratedDocument<ILoyaltyTransaction>;

const loyaltyTransactionSchema = new Schema<ILoyaltyTransaction>(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        points: { type: Number, required: true },
        reason: { type: String, enum: Object.values(LOYALTY_REASONS), required: true },
        orderId: { type: Schema.Types.ObjectId, ref: "Order" },
        note: { type: String, maxLength: 200 },
        actorId: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

loyaltyTransactionSchema.index({ user: 1, createdAt: -1 });
// One accrual per order, enforced by the database rather than by a check
// that two concurrent webhooks would both pass.
loyaltyTransactionSchema.index(
    { orderId: 1, reason: 1 },
    { unique: true, partialFilterExpression: { orderId: { $exists: true } } }
);

export const LoyaltyTransaction =
    (mongoose.models.LoyaltyTransaction as Model<ILoyaltyTransaction>) ??
    model<ILoyaltyTransaction>("LoyaltyTransaction", loyaltyTransactionSchema);
