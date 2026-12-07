import mongoose, { model, Schema, Types, type HydratedDocument, type Model } from "mongoose";

/**
 * Runtime configuration that operations changes without a deploy.
 *
 * Distinct from environment variables: those are deployment concerns (which
 * database, which API key) and belong in secrets. These are business decisions
 * — the return window, the free-shipping threshold — which change on a Tuesday
 * because someone decided they should.
 */
export interface ISetting {
    _id: Types.ObjectId;
    key: string;
    value: unknown;
    type: "string" | "number" | "boolean" | "json";
    group: string;
    description?: string;
    updatedBy?: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type SettingDocument = HydratedDocument<ISetting>;

export const settingSchema = new Schema<ISetting>(
    {
        key: { type: String, required: true, unique: true },
        value: { type: Schema.Types.Mixed, required: true },
        type: { type: String, enum: ["string", "number", "boolean", "json"], required: true },
        group: { type: String, required: true, default: "general" },
        description: { type: String },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

settingSchema.index({ group: 1 });

export const Setting =
    (mongoose.models.Setting as Model<ISetting>) ?? model<ISetting>("Setting", settingSchema);
