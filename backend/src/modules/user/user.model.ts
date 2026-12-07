import mongoose, { model, Schema, type HydratedDocument, type Model, type Types } from "mongoose";
import {
    AUTH_PROVIDERS,
    GENDERS,
    PRIVATE_USER_FIELDS,
    USER_ROLES,
    USER_STATUS,
    type AuthProvider,
    type Gender,
    type UserRole,
    type UserStatus,
} from "../../shared/constants.js";
import type { StoredImage } from "../../shared/types.js";

export const DEFAULT_PROFILE_IMAGE: StoredImage = {
    url: "https://res.cloudinary.com/dulsrsc7l/image/upload/v1708529706/l60Hf_flogsg.png",
    id: "l60Hf_flogsg",
};

export interface LinkedProvider {
    name: AuthProvider;
    id: string;
}

export interface IUser {
    _id: Types.ObjectId;
    userName?: string;
    email: string;
    password?: string;
    isConfirmed: boolean;
    isLogged: boolean;
    profileImage: StoredImage;
    providers: LinkedProvider[];
    isDeleted: boolean;
    gender?: Gender;
    status: UserStatus;
    role: UserRole;
    phone?: string;
    forgetCode?: string;
    activationCode?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface IUserMethods {
    /** Returns the document without any sensitive field. */
    toPublicObject(): Record<string, unknown>;
}

export type UserModelType = Model<IUser, Record<string, never>, IUserMethods>;
export type UserDocument = HydratedDocument<IUser, IUserMethods>;

export const userSchema = new Schema<IUser, UserModelType, IUserMethods>(
    {
        /*
         * Not unique. It is a display name shown on orders and reviews, not a
         * login handle — sign-in is by e-mail. A unique index here means the
         * hundredth customer called "Ahmed Mohamed" cannot register at all,
         * which is a defect rather than a policy.
         */
        userName: { type: String, minLength: 3, maxLength: 30 },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: {
            type: String,
            // social accounts have no local password
            required: function requiresPassword(this: IUser) {
                return !this.providers?.length;
            },
        },
        isConfirmed: { type: Boolean, default: false },
        isLogged: { type: Boolean, default: false },
        profileImage: {
            url: { type: String, default: DEFAULT_PROFILE_IMAGE.url },
            id: { type: String, default: DEFAULT_PROFILE_IMAGE.id },
        },
        /** Linked social accounts, e.g. { name: "google", id: "1075..." }. */
        providers: [
            {
                _id: false,
                name: { type: String, enum: Object.values(AUTH_PROVIDERS) },
                id: { type: String },
            },
        ],
        /** Soft delete — the document stays for order history integrity. */
        isDeleted: { type: Boolean, default: false },
        gender: { type: String, enum: Object.values(GENDERS) },
        status: { type: String, enum: Object.values(USER_STATUS), default: USER_STATUS.OFFLINE },
        role: { type: String, enum: Object.values(USER_ROLES), default: USER_ROLES.USER },
        phone: String,
        forgetCode: String,
        activationCode: String,
    },
    { timestamps: true }
);

userSchema.methods.toPublicObject = function toPublicObject(this: UserDocument) {
    const user = this.toObject() as unknown as Record<string, unknown>;
    PRIVATE_USER_FIELDS.forEach((field) => delete user[field]);
    return user;
};

userSchema.index({ "providers.name": 1, "providers.id": 1 });

// The admin list excludes deleted users and reports on recent signups and
// confirmation state; the social login path looks users up by provider id.
userSchema.index({ isDeleted: 1, createdAt: -1 });
userSchema.index({ isConfirmed: 1 });
userSchema.index({ status: 1 });
userSchema.index({ "providers.providerId": 1 }, { sparse: true });

export const User =
    (mongoose.models.User as UserModelType) ??
    model<IUser, UserModelType>("User", userSchema);
