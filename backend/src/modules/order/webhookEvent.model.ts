import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * One row per provider event, keyed by the provider's own id.
 *
 * The unique index *is* the idempotency mechanism. Stripe redelivers on any
 * timeout or non-2xx, and without this a redelivered `session.expired` would
 * restore the same stock twice.
 */
export interface IWebhookEvent {
    _id: Types.ObjectId;
    provider: string;
    providerEventId: string;
    type: string;
    processedAt?: Date;
    error?: string;
    createdAt: Date;
}

export type WebhookEventDocument = HydratedDocument<IWebhookEvent>;

const webhookEventSchema = new Schema<IWebhookEvent>(
    {
        provider: { type: String, required: true, default: "stripe" },
        providerEventId: { type: String, required: true, unique: true },
        type: { type: String, required: true },
        processedAt: { type: Date },
        error: { type: String },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

webhookEventSchema.index({ type: 1, createdAt: -1 });

export const WebhookEvent =
    (mongoose.models.WebhookEvent as Model<IWebhookEvent>) ??
    model<IWebhookEvent>("WebhookEvent", webhookEventSchema);
