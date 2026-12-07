/**
 * Permission catalogue and the role bundles that grant it.
 *
 * Routes assert a permission, never a role name. Adding a role then costs one
 * entry in ROLE_PERMISSIONS instead of a search through every router for
 * `isAuthorized(ADMIN)`.
 *
 * `.any` marks the difference between reading your own resource and reading
 * everyone's: `order:read` is what a customer holds, `order:read.any` is staff.
 */
import { USER_ROLES, type UserRole } from "./constants.js";

export const PERMISSIONS = {
    // catalogue
    PRODUCT_CREATE: "product:create",
    PRODUCT_UPDATE: "product:update",
    PRODUCT_DELETE: "product:delete",
    CATEGORY_WRITE: "category:write",
    BRAND_WRITE: "brand:write",

    // inventory sits with the catalogue for now: one warehouse, one operator
    INVENTORY_ADJUST: "inventory:adjust",

    // orders
    ORDER_READ_ANY: "order:read.any",
    ORDER_UPDATE_STATUS: "order:update.status",
    ORDER_CANCEL_ANY: "order:cancel.any",

    // money
    PAYMENT_READ: "payment:read",
    PAYMENT_REFUND: "payment:refund",

    // returns
    RETURN_READ_ANY: "return:read.any",
    RETURN_DECIDE: "return:decide",

    // promotions
    COUPON_READ: "coupon:read",
    COUPON_WRITE: "coupon:write",

    // community
    REVIEW_MODERATE: "review:moderate",

    // people
    USER_READ: "user:read",
    ROLE_ASSIGN: "role:assign",

    // content
    CONTENT_WRITE: "content:write",

    // fulfilment
    SHIPPING_WRITE: "shipping:write",
    TAX_WRITE: "tax:write",

    // ledgers
    LOYALTY_ADJUST: "loyalty:adjust",
    WALLET_ADJUST: "wallet:adjust",
    GIFTCARD_WRITE: "giftcard:write",
    GIFTCARD_READ: "giftcard:read",

    // platform
    REPORT_READ: "report:read",
    AUDIT_READ: "audit:read",
    SETTINGS_WRITE: "settings:write",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const CATALOGUE_PERMISSIONS: Permission[] = [
    PERMISSIONS.PRODUCT_CREATE,
    PERMISSIONS.PRODUCT_UPDATE,
    PERMISSIONS.PRODUCT_DELETE,
    PERMISSIONS.CATEGORY_WRITE,
    PERMISSIONS.BRAND_WRITE,
    PERMISSIONS.INVENTORY_ADJUST,
    PERMISSIONS.SHIPPING_WRITE,
    PERMISSIONS.CONTENT_WRITE,
    PERMISSIONS.REVIEW_MODERATE,
];

const SUPPORT_PERMISSIONS: Permission[] = [
    PERMISSIONS.ORDER_READ_ANY,
    PERMISSIONS.ORDER_UPDATE_STATUS,
    PERMISSIONS.ORDER_CANCEL_ANY,
    PERMISSIONS.RETURN_READ_ANY,
    PERMISSIONS.RETURN_DECIDE,
    PERMISSIONS.REVIEW_MODERATE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.WALLET_ADJUST,
    PERMISSIONS.GIFTCARD_READ,
];

const FINANCE_PERMISSIONS: Permission[] = [
    PERMISSIONS.ORDER_READ_ANY,
    PERMISSIONS.PAYMENT_READ,
    PERMISSIONS.PAYMENT_REFUND,
    PERMISSIONS.RETURN_READ_ANY,
    PERMISSIONS.REPORT_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.COUPON_READ,
    PERMISSIONS.TAX_WRITE,
    PERMISSIONS.LOYALTY_ADJUST,
    PERMISSIONS.WALLET_ADJUST,
    PERMISSIONS.GIFTCARD_WRITE,
    PERMISSIONS.GIFTCARD_READ,
];

/**
 * Splitting support from catalogue from finance is the whole point: with a
 * single admin flag, whoever edits product copy can also refund to their own
 * card.
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
    [USER_ROLES.ADMIN]: Object.values(PERMISSIONS),
    [USER_ROLES.CATALOGUE]: CATALOGUE_PERMISSIONS,
    [USER_ROLES.SUPPORT]: SUPPORT_PERMISSIONS,
    [USER_ROLES.FINANCE]: FINANCE_PERMISSIONS,
    [USER_ROLES.USER]: [],
};

/** Every permission a role carries, as a set for O(1) checks. */
export const permissionsFor = (role: UserRole): ReadonlySet<Permission> =>
    new Set(ROLE_PERMISSIONS[role] ?? []);

export const roleHas = (role: UserRole, permission: Permission): boolean =>
    permissionsFor(role).has(permission);

