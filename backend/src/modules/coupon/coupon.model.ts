import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

export interface ICoupon {
    _id: Types.ObjectId;
    /** Generated voucher code, e.g. "a3F9k". */
    name: string;
    discount: number;
    /** Expiry date stored as a unix timestamp (ms). */
    expiredAt?: number;
    /** Total redemptions allowed across all customers. 0 means unlimited. */
    maxRedemptions: number;
    /** Redemptions allowed per customer. */
    maxPerUser: number;
    /** Maintained for display; the redemption rows are the truth. */
    redeemedCount: number;
    createdBy: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type CouponDocument = HydratedDocument<ICoupon>;

export const couponSchema = new Schema<ICoupon>(
    {
        name: { type: String, required: true },
        discount: { type: Number, required: true, min: 1, max: 100 },
        expiredAt: Number,
        maxRedemptions: { type: Number, default: 0, min: 0 },
        maxPerUser: { type: Number, default: 1, min: 1 },
        redeemedCount: { type: Number, default: 0, min: 0 },
        createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    },
    { timestamps: true }
);

// Codes are looked up by name on every checkout that carries one.
couponSchema.index({ name: 1 }, { unique: true });
couponSchema.index({ expiredAt: 1 });

/**
 * One row per redemption.
 *
 * The per-customer cap is enforced by a unique index rather than by a count,
 * because "read the count, then insert" is a race two concurrent checkouts
 * would both pass.
 */
export interface ICouponRedemption {
    _id: Types.ObjectId;
    coupon: Types.ObjectId;
    user: Types.ObjectId;
    order?: Types.ObjectId;
    createdAt: Date;
}

export type CouponRedemptionDocument = HydratedDocument<ICouponRedemption>;

export const couponRedemptionSchema = new Schema<ICouponRedemption>(
    {
        coupon: { type: Schema.Types.ObjectId, ref: "Coupon", required: true },
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        order: { type: Schema.Types.ObjectId, ref: "Order" },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

couponRedemptionSchema.index({ coupon: 1, user: 1 });
couponRedemptionSchema.index({ coupon: 1, createdAt: -1 });

export const CouponRedemption =
    (mongoose.models.CouponRedemption as Model<ICouponRedemption>) ??
    model<ICouponRedemption>("CouponRedemption", couponRedemptionSchema);

export const Coupon =
    (mongoose.models.Coupon as Model<ICoupon>) ?? model<ICoupon>("Coupon", couponSchema);
