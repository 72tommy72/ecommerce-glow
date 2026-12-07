import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

export const NOTIFICATION_CHANNELS = {
    EMAIL: "email",
    IN_APP: "in_app",
} as const;
export type NotificationChannel =
    (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS];

export const NOTIFICATION_KINDS = {
    TRANSACTIONAL: "transactional",
    MARKETING: "marketing",
} as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[keyof typeof NOTIFICATION_KINDS];

/**
 * One row per attempted delivery.
 *
 * "Did the customer get the email" is asked constantly, and the honest answer
 * needs a record rather than a guess.
 */
export interface INotification {
    _id: Types.ObjectId;
    user?: Types.ObjectId;
    /** Kept separately because a recipient need not have an account. */
    email?: string;
    template: string;
    kind: NotificationKind;
    channel: NotificationChannel;
    subject?: string;
    body?: string;
    status: "pending" | "sent" | "failed" | "suppressed";
    error?: string;
    readAt?: Date;
    metadata?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}

export type NotificationDocument = HydratedDocument<INotification>;

const notificationSchema = new Schema<INotification>(
    {
        user: { type: Schema.Types.ObjectId, ref: "User" },
        email: { type: String },
        template: { type: String, required: true },
        kind: {
            type: String,
            enum: Object.values(NOTIFICATION_KINDS),
            default: NOTIFICATION_KINDS.TRANSACTIONAL,
        },
        channel: {
            type: String,
            enum: Object.values(NOTIFICATION_CHANNELS),
            default: NOTIFICATION_CHANNELS.EMAIL,
        },
        subject: { type: String },
        body: { type: String },
        status: {
            type: String,
            enum: ["pending", "sent", "failed", "suppressed"],
            default: "pending",
        },
        error: { type: String },
        readAt: { type: Date },
        metadata: { type: Schema.Types.Mixed },
    },
    { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, channel: 1, readAt: 1 });
notificationSchema.index({ template: 1, createdAt: -1 });

export const Notification =
    (mongoose.models.Notification as Model<INotification>) ??
    model<INotification>("Notification", notificationSchema);
