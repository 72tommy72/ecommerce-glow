import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * Append-only record of anything touching money, permissions or customer data.
 *
 * Nothing in the codebase updates or deletes these rows. If that ever becomes
 * necessary, it is a retention job with its own review — not a service method,
 * because a log the actor can edit records nothing.
 */
export interface IAuditLog {
    _id: Types.ObjectId;
    /** Null when a job or a webhook acted rather than a person. */
    actorId?: Types.ObjectId;
    actorType: "user" | "system";
    actorRole?: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    /** Only the fields that changed, and only for auditable resources. */
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    reason?: string;
    ip?: string;
    userAgent?: string;
    requestId?: string;
    createdAt: Date;
}

export type AuditLogDocument = HydratedDocument<IAuditLog>;

export const auditLogSchema = new Schema<IAuditLog>(
    {
        actorId: { type: Schema.Types.ObjectId, ref: "User" },
        actorType: { type: String, enum: ["user", "system"], default: "user" },
        actorRole: { type: String },
        action: { type: String, required: true },
        resourceType: { type: String, required: true },
        resourceId: { type: String },
        before: { type: Schema.Types.Mixed },
        after: { type: Schema.Types.Mixed },
        reason: { type: String },
        ip: { type: String },
        userAgent: { type: String },
        requestId: { type: String },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

// The three ways this table is read: by resource, by actor, by recency.
auditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

export const AuditLog =
    (mongoose.models.AuditLog as Model<IAuditLog>) ?? model<IAuditLog>("AuditLog", auditLogSchema);
