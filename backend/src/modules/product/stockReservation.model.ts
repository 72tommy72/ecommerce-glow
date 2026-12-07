import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * A claim on stock that has not been paid for yet.
 *
 * Decrementing on add-to-cart lets abandoned carts starve the shop.
 * Decrementing only once payment succeeds oversells during the payment window,
 * which for a card payment is minutes. A reservation with an expiry covers the
 * gap: stock is taken at checkout, released automatically if payment never
 * lands, and committed when it does.
 */
export interface IStockReservation {
    _id: Types.ObjectId;
    order: Types.ObjectId;
    productId: Types.ObjectId;
    quantity: number;
    status: "active" | "committed" | "released";
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
}

export type StockReservationDocument = HydratedDocument<IStockReservation>;

const stockReservationSchema = new Schema<IStockReservation>(
    {
        order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        quantity: { type: Number, required: true, min: 1 },
        status: {
            type: String,
            enum: ["active", "committed", "released"],
            default: "active",
        },
        expiresAt: { type: Date, required: true },
    },
    { timestamps: true }
);

// The sweeper's only query, and the reason it stays cheap.
stockReservationSchema.index({ status: 1, expiresAt: 1 });
stockReservationSchema.index({ order: 1 });

export const StockReservation =
    (mongoose.models.StockReservation as Model<IStockReservation>) ??
    model<IStockReservation>("StockReservation", stockReservationSchema);
