import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * A return is a request, not an action.
 *
 * Splitting the request from the refund is what keeps the money side
 * reconcilable: approving a return is not the same as agreeing the goods came
 * back in a state worth refunding.
 */
export const RETURN_STATUS = {
    REQUESTED: "requested",
    APPROVED: "approved",
    REJECTED: "rejected",
    RECEIVED: "received",
    INSPECTED: "inspected",
    REFUNDED: "refunded",
} as const;
export type ReturnStatus = (typeof RETURN_STATUS)[keyof typeof RETURN_STATUS];

export const RETURN_REASONS = {
    DAMAGED: "damaged",
    WRONG_ITEM: "wrong_item",
    NOT_AS_DESCRIBED: "not_as_described",
    CHANGED_MIND: "changed_mind",
    ARRIVED_LATE: "arrived_late",
    OTHER: "other",
} as const;
export type ReturnReason = (typeof RETURN_REASONS)[keyof typeof RETURN_REASONS];

export interface IReturnItem {
    productId: Types.ObjectId;
    name: string;
    quantity: number;
    /** What was paid per unit, copied from the order line. */
    itemPrice: number;
    reason: ReturnReason;
    /** Decided at inspection: back on the shelf, or written off. */
    disposition?: "restock" | "damaged";
    refundedAmount?: number;
}

export interface IReturnRequest {
    _id: Types.ObjectId;
    order: Types.ObjectId;
    user: Types.ObjectId;
    items: IReturnItem[];
    status: ReturnStatus;
    comment?: string;
    decidedBy?: Types.ObjectId;
    decisionNote?: string;
    decidedAt?: Date;
    receivedAt?: Date;
    inspectedAt?: Date;
    refundAmount?: number;
    refundedAt?: Date;
    refundReference?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type ReturnRequestDocument = HydratedDocument<IReturnRequest>;

const returnItemSchema = new Schema<IReturnItem>(
    {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        itemPrice: { type: Number, required: true, min: 0 },
        reason: { type: String, enum: Object.values(RETURN_REASONS), required: true },
        disposition: { type: String, enum: ["restock", "damaged"] },
        refundedAmount: { type: Number, min: 0 },
    },
    { _id: false }
);

const returnRequestSchema = new Schema<IReturnRequest>(
    {
        order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        items: { type: [returnItemSchema], required: true },
        status: {
            type: String,
            enum: Object.values(RETURN_STATUS),
            default: RETURN_STATUS.REQUESTED,
        },
        comment: { type: String, maxLength: 500 },
        decidedBy: { type: Schema.Types.ObjectId, ref: "User" },
        decisionNote: { type: String, maxLength: 500 },
        decidedAt: { type: Date },
        receivedAt: { type: Date },
        inspectedAt: { type: Date },
        refundAmount: { type: Number, min: 0 },
        refundedAt: { type: Date },
        refundReference: { type: String },
    },
    { timestamps: true }
);

returnRequestSchema.index({ user: 1, createdAt: -1 });
returnRequestSchema.index({ order: 1 });
returnRequestSchema.index({ status: 1, createdAt: -1 });

export const ReturnRequest =
    (mongoose.models.ReturnRequest as Model<IReturnRequest>) ??
    model<IReturnRequest>("ReturnRequest", returnRequestSchema);
