export const USER_ROLES = {
    ADMIN: "admin",
    SUPPORT: "support",
    CATALOGUE: "catalogue",
    FINANCE: "finance",
    USER: "user",
} as const;
export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const USER_STATUS = {
    ONLINE: "online",
    OFFLINE: "offline",
} as const;
export type UserStatus = (typeof USER_STATUS)[keyof typeof USER_STATUS];

export const GENDERS = {
    MALE: "male",
    FEMALE: "female",
} as const;
export type Gender = (typeof GENDERS)[keyof typeof GENDERS];

export const AUTH_PROVIDERS = {
    LOCAL: "local",
    GOOGLE: "google",
    FACEBOOK: "facebook",
    TWITTER: "twitter",
} as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[keyof typeof AUTH_PROVIDERS];

export const ORDER_STATUS = {
    PLACED: "placed",
    SHIPPED: "shipped",
    CANCELED: "canceled",
    DELIVERED: "delivered",
    REFUNDED: "refunded",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const PAYMENT_METHODS = {
    CASH: "cash",
    VISA: "visa",
} as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

/** Fields that must never leave the API. */
export const PRIVATE_USER_FIELDS = [
    "password",
    "activationCode",
    "forgetCode",
    "__v",
] as const;
