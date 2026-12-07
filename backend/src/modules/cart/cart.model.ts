import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

export interface ICartItem {
    productId: Types.ObjectId;
    quantity: number;
}

export interface ICart {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    products: ICartItem[];
    subTotal: number;
    createdAt: Date;
    updatedAt: Date;
}

export type CartDocument = HydratedDocument<ICart>;

export const cartSchema = new Schema<ICart>(
    {
        userId: { type: Schema.Types.ObjectId, required: true, ref: "User" },
        products: [
            {
                productId: { type: Schema.Types.ObjectId, required: true, ref: "Product" },
                quantity: { type: Number, required: true, min: 1 },
            },
        ],
        subTotal: { type: Number, required: true, default: 0 },
    },
    { timestamps: true, toJSON: { virtuals: true }, strictQuery: true }
);

export const Cart = (mongoose.models.Cart as Model<ICart>) ?? model<ICart>("Cart", cartSchema);
