import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/** A group of destinations that share delivery pricing. */
export interface IShippingZone {
    _id: Types.ObjectId;
    name: string;
    /** ISO-3166 alpha-2 codes, or ["*"] as the catch-all. */
    countries: string[];
    regions?: string[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface IShippingMethod {
    _id: Types.ObjectId;
    zone: Types.ObjectId;
    name: string;
    description?: string;
    /** Flat charge, or a charge per weight bracket. */
    pricingType: "flat" | "weight";
    priceCents: number;
    /** Only for weight pricing: additional charge per kilo above the first. */
    perKiloCents?: number;
    minDeliveryDays: number;
    maxDeliveryDays: number;
    /** Order subtotal above which this method is free. 0 disables it. */
    freeAboveCents: number;
    isActive: boolean;
    position: number;
    createdAt: Date;
    updatedAt: Date;
}

export type ShippingZoneDocument = HydratedDocument<IShippingZone>;
export type ShippingMethodDocument = HydratedDocument<IShippingMethod>;

const shippingZoneSchema = new Schema<IShippingZone>(
    {
        name: { type: String, required: true, trim: true },
        countries: { type: [String], required: true, default: [] },
        regions: { type: [String], default: undefined },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

const shippingMethodSchema = new Schema<IShippingMethod>(
    {
        zone: { type: Schema.Types.ObjectId, ref: "ShippingZone", required: true },
        name: { type: String, required: true, trim: true },
        description: { type: String, trim: true },
        pricingType: { type: String, enum: ["flat", "weight"], default: "flat" },
        priceCents: { type: Number, required: true, min: 0 },
        perKiloCents: { type: Number, min: 0 },
        minDeliveryDays: { type: Number, required: true, min: 0 },
        maxDeliveryDays: { type: Number, required: true, min: 0 },
        freeAboveCents: { type: Number, default: 0, min: 0 },
        isActive: { type: Boolean, default: true },
        position: { type: Number, default: 0 },
    },
    { timestamps: true }
);

shippingZoneSchema.index({ countries: 1, isActive: 1 });
shippingMethodSchema.index({ zone: 1, isActive: 1, position: 1 });

export const ShippingZone =
    (mongoose.models.ShippingZone as Model<IShippingZone>) ??
    model<IShippingZone>("ShippingZone", shippingZoneSchema);
export const ShippingMethod =
    (mongoose.models.ShippingMethod as Model<IShippingMethod>) ??
    model<IShippingMethod>("ShippingMethod", shippingMethodSchema);
