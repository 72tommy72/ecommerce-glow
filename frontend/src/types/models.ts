/** Domain objects exactly as the API returns them. */

export interface StoredImage {
    id: string;
    url: string;
}

export interface PageMeta {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

export type UserRole = "admin" | "support" | "catalogue" | "finance" | "user";
export type Gender = "male" | "female";
export type OrderStatus = "placed" | "shipped" | "delivered" | "canceled" | "refunded";
export type PaymentMethod = "cash" | "visa";
export type SocialProvider = "google" | "facebook" | "twitter";

export interface User {
    _id: string;
    userName?: string;
    email: string;
    role: UserRole;
    phone?: string;
    gender?: Gender;
    isConfirmed: boolean;
    status?: "online" | "offline";
    profileImage?: StoredImage;
    /** Present only on the admin listing, which joins the two ledgers. */
    walletBalance?: number;
    loyaltyPoints?: number;
    createdAt: string;
}

export interface UserStatistics {
    total: number;
    online: number;
    newThisWeek: number;
    unconfirmed: number;
}

export interface Category {
    _id: string;
    name: string;
    slug: string;
    image?: StoredImage;
    productsCount?: number;
}

export interface Brand {
    _id: string;
    name: string;
    slug: string;
    image?: StoredImage;
    productsCount?: number;
}

export interface SubCategory {
    _id: string;
    name: string;
    slug: string;
    image?: StoredImage;
    categoryId?: string | Category;
}

export interface Product {
    _id: string;
    name: string;
    description?: string;
    images?: StoredImage[];
    defaultImage?: StoredImage;
    price: number;
    discount?: number;
    /** Virtual: price after the discount. */
    finalPrice?: number;
    availableItems: number;
    soldItems?: number;
    averageRating?: number;
    totalReviews?: number;
    category?: string | Category;
    subCategory?: string | SubCategory;
    brand?: string | Brand;
    createdAt?: string;
}

export interface Review {
    _id: string;
    productId?: string | Pick<Product, "_id" | "name" | "defaultImage">;
    userId?: Pick<User, "_id" | "userName" | "profileImage">;
    rating: number;
    comment?: string;
    isVerifiedPurchase?: boolean;
    createdAt: string;
}

export type RatingBreakdown = Record<number, number>;

export interface ReviewMeta extends PageMeta {
    averageRating?: number;
    breakdown?: RatingBreakdown;
}

export interface CartItem {
    _id?: string;
    productId: Product;
    quantity: number;
}

export interface Cart {
    _id?: string;
    userId?: string;
    products: CartItem[];
    subTotal: number;
}

export interface Wishlist {
    _id?: string;
    userId?: string;
    products: Product[];
}

export interface OrderItem {
    productId?: string | Product;
    quantity: number;
    name: string;
    itemPrice: number;
    totalPrice: number;
}

export interface Order {
    _id: string;
    user?: string | Pick<User, "_id" | "userName" | "email">;
    products: OrderItem[];
    invoice?: { id?: string; url?: string };
    address: string;
    phone: string;
    price: number;
    /** Virtual: price after the coupon discount. */
    finalPrice?: number;
    status: OrderStatus;
    payment: PaymentMethod;
    isPaid?: boolean;
    paidAt?: string;
    coupon?: { id?: string; name?: string; discount?: number };
    /** Frozen at checkout — a later rule change must not alter an old invoice. */
    shippingCents?: number;
    shippingMethod?: { id?: string; name?: string };
    taxCents?: number;
    taxRate?: number;
    createdAt: string;
}

export interface Coupon {
    _id: string;
    name: string;
    discount: number;
    expiredAt?: number;
}

export interface RevenuePoint {
    date: string;
    revenue: number;
    orders: number;
}

export interface DashboardStats {
    totals: {
        revenue: number;
        orders: number;
        products: number;
        users: number;
        reviews: number;
    };
    ordersByStatus: Record<string, number>;
    revenueSeries: RevenuePoint[];
    topProducts: Product[];
    recentOrders: Order[];
    rangeDays: number;
}

/** Every list endpoint answers with items plus pagination metadata. */
export interface Paged<T, M = PageMeta> {
    items: T[];
    meta?: M;
}

export type PostStatus = "draft" | "published";

export interface Post {
    _id: string;
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    coverImage?: StoredImage;
    status: PostStatus;
    publishedAt?: string;
    createdBy?: Pick<User, "_id" | "userName" | "profileImage">;
    createdAt: string;
    updatedAt: string;
}

/* ------------------------------- returns -------------------------------- */

export type ReturnStatus =
    | "requested"
    | "approved"
    | "rejected"
    | "received"
    | "inspected"
    | "refunded";

export type ReturnReason =
    | "damaged"
    | "wrong_item"
    | "not_as_described"
    | "changed_mind"
    | "arrived_late"
    | "other";

export interface ReturnItem {
    productId: string | Product;
    name: string;
    quantity: number;
    itemPrice: number;
    reason: ReturnReason;
    disposition?: "restock" | "damaged";
    refundedAmount?: number;
}

export interface ReturnRequest {
    _id: string;
    order: string | Order;
    user: string | Pick<User, "_id" | "userName" | "email">;
    items: ReturnItem[];
    status: ReturnStatus;
    comment?: string;
    decisionNote?: string;
    decidedAt?: string;
    receivedAt?: string;
    inspectedAt?: string;
    refundAmount?: number;
    refundedAt?: string;
    refundReference?: string;
    createdAt: string;
}

/* ------------------------------- ledgers -------------------------------- */

export interface WalletTransaction {
    _id: string;
    amount: number;
    currency: string;
    reason: "refund" | "gift_card" | "purchase" | "manual_credit" | "manual_debit";
    orderId?: string;
    note?: string;
    createdAt: string;
}

export interface LoyaltyTransaction {
    _id: string;
    points: number;
    reason: "order_earned" | "order_reversed" | "redeemed" | "manual_adjustment" | "expired";
    orderId?: string;
    note?: string;
    createdAt: string;
}

export interface GiftCard {
    _id: string;
    last4: string;
    initialAmount: number;
    balance: number;
    currency: string;
    issuedTo?: string | Pick<User, "_id" | "userName" | "email">;
    expiresAt?: string;
    isActive: boolean;
    createdAt: string;
}

/* ---------------------------- notifications ----------------------------- */

export interface AppNotification {
    _id: string;
    user?: string | Pick<User, "_id" | "userName" | "email">;
    email?: string;
    template: string;
    kind: "transactional" | "marketing";
    channel: "email" | "in_app";
    subject?: string;
    body?: string;
    status: "pending" | "sent" | "failed" | "suppressed";
    error?: string;
    readAt?: string;
    createdAt: string;
}

/* ------------------------- shipping, tax, settings ---------------------- */

export interface ShippingZone {
    _id: string;
    name: string;
    countries: string[];
    regions?: string[];
    isActive: boolean;
}

export interface ShippingMethod {
    _id: string;
    zone: string | ShippingZone;
    name: string;
    description?: string;
    pricingType: "flat" | "weight";
    priceCents: number;
    perKiloCents?: number;
    minDeliveryDays: number;
    maxDeliveryDays: number;
    freeAboveCents: number;
    isActive: boolean;
    position: number;
}

export interface ShippingOption {
    methodId: string;
    name: string;
    description?: string;
    priceCents: number;
    isFree: boolean;
    minDeliveryDays: number;
    maxDeliveryDays: number;
}

export interface TaxClass {
    _id: string;
    name: string;
    code: string;
    isDefault: boolean;
}

export interface TaxRate {
    _id: string;
    taxClass: string | TaxClass;
    country: string;
    region?: string;
    rate: number;
    name: string;
    isActive: boolean;
}

export interface Setting {
    key: string;
    value: unknown;
    type: "string" | "number" | "boolean" | "json";
    group: string;
    description?: string;
    isDefault: boolean;
    updatedAt?: string;
}

/* ------------------------------- reports -------------------------------- */

export interface SalesSummary {
    revenue: number;
    orders: number;
    newCustomers: number;
    lowStockProducts: number;
    averageOrderValue: number;
    change: { revenue: number; orders: number };
}

export interface SalesPoint {
    date: string;
    revenue: number;
    orders: number;
}

export interface AuditLog {
    _id: string;
    actorId?: Pick<User, "_id" | "userName" | "email">;
    actorType: "user" | "system";
    actorRole?: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    reason?: string;
    ip?: string;
    requestId?: string;
    createdAt: string;
}

/* -------------------------------- search -------------------------------- */

export interface Facet {
    _id: string;
    name: string;
    count: number;
}

export interface SearchFacets {
    categories: Facet[];
    brands: Facet[];
}

export interface SearchResponse {
    data: Product[];
    facets: SearchFacets;
    priceRange: { min: number; max: number };
    meta: PageMeta;
}

export interface Suggestions {
    products: Array<Pick<Product, "_id" | "name" | "slug" | "price" | "defaultImage">>;
    categories: Array<Pick<Category, "_id" | "name" | "slug">>;
    brands: Array<Pick<Brand, "_id" | "name" | "slug">>;
}
