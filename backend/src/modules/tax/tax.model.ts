import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * A tax class groups products that are taxed alike — standard, reduced, zero.
 * Rates hang off the class and the destination, never off the product, so
 * changing a rate is one row rather than a catalogue migration.
 */
export interface ITaxClass {
    _id: Types.ObjectId;
    name: string;
    code: string;
    isDefault: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface ITaxRate {
    _id: Types.ObjectId;
    taxClass: Types.ObjectId;
    /** ISO-3166 alpha-2, or "*" for everywhere not matched more specifically. */
    country: string;
    /** Optional narrowing inside a country. */
    region?: string;
    /** Percentage, stored as given: 14 means 14%. */
    rate: number;
    name: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type TaxClassDocument = HydratedDocument<ITaxClass>;
export type TaxRateDocument = HydratedDocument<ITaxRate>;

const taxClassSchema = new Schema<ITaxClass>(
    {
        name: { type: String, required: true, trim: true },
        code: { type: String, required: true, unique: true, lowercase: true, trim: true },
        isDefault: { type: Boolean, default: false },
    },
    { timestamps: true }
);

const taxRateSchema = new Schema<ITaxRate>(
    {
        taxClass: { type: Schema.Types.ObjectId, ref: "TaxClass", required: true },
        country: { type: String, required: true, uppercase: true, trim: true },
        region: { type: String, trim: true },
        rate: { type: Number, required: true, min: 0, max: 100 },
        name: { type: String, required: true, trim: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

// One active rate per class per destination; the partial filter lets an
// inactive historical rate stay in the table without colliding.
taxRateSchema.index(
    { taxClass: 1, country: 1, region: 1 },
    { unique: true, partialFilterExpression: { isActive: true } }
);

export const TaxClass =
    (mongoose.models.TaxClass as Model<ITaxClass>) ?? model<ITaxClass>("TaxClass", taxClassSchema);
export const TaxRate =
    (mongoose.models.TaxRate as Model<ITaxRate>) ?? model<ITaxRate>("TaxRate", taxRateSchema);
