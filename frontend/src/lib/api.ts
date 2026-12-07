import { ApiError } from "./errors";
import type {
    Brand,
    Cart,
    Category,
    Coupon,
    DashboardStats,
    Order,
    AppNotification,
    AuditLog,
    GiftCard,
    LoyaltyTransaction,
    PageMeta,
    Paged,
    Post,
    ReturnReason,
    ReturnRequest,
    SearchResponse,
    Suggestions,
    SalesPoint,
    SalesSummary,
    Setting,
    ShippingMethod,
    ShippingOption,
    ShippingZone,
    TaxClass,
    TaxRate,
    WalletTransaction,
    Product,
    Review,
    ReviewMeta,
    SocialProvider,
    SubCategory,
    User,
    UserRole,
    UserStatistics,
    Wishlist,
} from "../types/models";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export const getToken = (): string | null => localStorage.getItem("token");
export const setToken = (token: string): void => localStorage.setItem("token", token);
export const clearToken = (): void => localStorage.removeItem("token");

/** The API uses different envelope keys per endpoint. */
interface Envelope<T> {
    success?: boolean;
    message?: T | string;
    data?: T;
    result?: T;
    results?: T;
    products?: T;
    brands?: T;
    meta?: PageMeta;
    stats?: unknown;
}

export const unwrap = <T>(json: Envelope<T>): T =>
    (json?.data ?? json?.result ?? json?.results ?? json?.products ?? json?.brands ?? json?.message) as T;

interface RequestOptions {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    isFormData?: boolean;
}

async function request<T = unknown>(
    path: string,
    { method = "GET", body, isFormData = false }: RequestOptions = {}
): Promise<Envelope<T> & Record<string, unknown>> {
    const headers: Record<string, string> = {};
    const token = getToken();

    if (token) headers.Authorization = `Bearer ${token}`;
    if (body && !isFormData) headers["Content-Type"] = "application/json";

    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: isFormData ? (body as BodyInit) : body ? JSON.stringify(body) : undefined,
    });

    const json = (await response.json().catch(() => ({}))) as Envelope<T> &
        Record<string, unknown>;

    if (!response.ok || json.success === false) {
        throw new ApiError((json.message as string) || "Something went wrong", response.status);
    }

    return json;
}

type QueryParams = Record<string, string | number | boolean | undefined | null>;

const toQuery = (params: QueryParams = {}): string => {
    const clean = Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== null && value !== ""
    );
    const query = new URLSearchParams(
        Object.fromEntries(clean.map(([key, value]) => [key, String(value)]))
    ).toString();
    return query ? `?${query}` : "";
};

export interface Credentials {
    email: string;
    password: string;
}

export interface RegisterPayload extends Credentials {
    userName: string;
    confirmPassword: string;
}

export const api = {
    /* ------------------------------- auth ------------------------------- */
    register: (body: RegisterPayload) =>
        request<{ message: string; emailSent: boolean }>("/auth/register", { method: "POST", body }),
    login: async (body: Credentials): Promise<string> => {
        const json = await request<string>("/auth/login", { method: "POST", body });
        const token = json.message as string;
        setToken(token);
        return token;
    },
    logout: () => request("/auth/logout", { method: "POST" }).catch(() => null),
    logoutAll: () => request("/auth/logout-all", { method: "POST" }),
    resendActivation: (email: string) =>
        request("/auth/resend-activation", { method: "POST", body: { email } }),
    forgetPassword: (email: string) =>
        request("/auth/forgetPassword", { method: "PATCH", body: { email } }),
    resetPassword: (body: {
        email: string;
        forgetCode: string;
        password: string;
        confirmPassword: string;
    }) => request("/auth/resetPassword", { method: "PATCH", body }),
    me: async (): Promise<User> => unwrap<User>(await request<User>("/auth/me")),
    socialLoginUrl: (provider: SocialProvider): string => `${BASE_URL}/auth/${provider}`,

    /* ------------------------------ journal ----------------------------- */
    posts: async (params: QueryParams = {}) => {
        const json = await request<Envelope<Post[]>>(`/post${toQuery(params)}`);
        return { items: unwrap<Post[]>(json) ?? [], meta: json.meta };
    },
    post: async (slug: string) => unwrap<Post>(await request<Envelope<Post>>(`/post/${slug}`)),

    /* ------------------------------- search ----------------------------- */
    search: (params: QueryParams = {}) =>
        request<SearchResponse>(`/search${toQuery(params)}`),

    suggest: async (q: string) =>
        unwrap<Suggestions>(await request<Envelope<Suggestions>>(`/search/suggest?q=${encodeURIComponent(q)}`)),

    /* ------------------------------ returns ----------------------------- */
    requestReturn: (body: {
        orderId: string;
        items: Array<{ productId: string; quantity: number; reason: ReturnReason }>;
        comment?: string;
    }) => request<Envelope<ReturnRequest>>("/returns", { method: "POST", body }),

    returns: async (params: QueryParams = {}) => {
        const json = await request<Envelope<ReturnRequest[]>>(`/returns${toQuery(params)}`);
        return { items: unwrap<ReturnRequest[]>(json) ?? [], meta: json.meta };
    },
    returnRequest: async (returnId: string) =>
        unwrap<ReturnRequest>(await request<Envelope<ReturnRequest>>(`/returns/${returnId}`)),

    /* ------------------------------- wallet ----------------------------- */
    wallet: async (params: QueryParams = {}) => {
        const json = await request<
            Envelope<WalletTransaction[]> & { balance: number }
        >(`/wallet${toQuery(params)}`);
        return {
            items: unwrap<WalletTransaction[]>(json) ?? [],
            balance: json.balance ?? 0,
            meta: json.meta,
        };
    },

    /* ------------------------------ loyalty ----------------------------- */
    loyalty: async (params: QueryParams = {}) => {
        const json = await request<
            Envelope<LoyaltyTransaction[]> & { balance: number }
        >(`/loyalty${toQuery(params)}`);
        return {
            items: unwrap<LoyaltyTransaction[]>(json) ?? [],
            balance: json.balance ?? 0,
            meta: json.meta,
        };
    },

    /* ----------------------------- gift cards --------------------------- */
    checkGiftCard: (code: string) =>
        request<Envelope<{ last4: string; balance: number; currency: string }>>(
            "/giftcard/check",
            { method: "POST", body: { code } }
        ),
    redeemGiftCard: (code: string) =>
        request<Envelope<{ amount: number; walletBalance: number }>>("/giftcard/redeem", {
            method: "POST",
            body: { code },
        }),

    /* --------------------------- notifications -------------------------- */
    notifications: async (params: QueryParams = {}) => {
        const json = await request<
            Envelope<AppNotification[]> & { unread: number }
        >(`/notification${toQuery(params)}`);
        return {
            items: unwrap<AppNotification[]>(json) ?? [],
            unread: json.unread ?? 0,
            meta: json.meta,
        };
    },
    markNotificationRead: (notificationId: string) =>
        request(`/notification/${notificationId}/read`, { method: "PATCH" }),
    markAllNotificationsRead: () => request("/notification/read-all", { method: "PATCH" }),

    /* ------------------------------ delivery ---------------------------- */
    shippingQuote: async (params: {
        country: string;
        subtotalCents: number;
        weightGrams?: number;
    }) =>
        unwrap<ShippingOption[]>(
            await request<Envelope<ShippingOption[]>>(`/shipping/quote${toQuery(params)}`)
        ) ?? [],

    /* ------------------------------ contact ----------------------------- */
    contact: (body: { name: string; email: string; subject: string; message: string }) =>
        request("/contact", { method: "POST", body }),

    /* ------------------------------ account ----------------------------- */
    profile: async (): Promise<User> => unwrap<User>(await request<User>("/user/profile")),
    updateProfile: (body: Partial<Pick<User, "userName" | "phone" | "gender">>) =>
        request<User>("/user/profile", { method: "PATCH", body }),
    changePassword: (body: { oldPassword: string; newPassword: string; confirmPassword: string }) =>
        request("/user/password", { method: "PATCH", body }),
    updateProfileImage: (formData: FormData) =>
        request<User>("/user/profile-image", { method: "PATCH", body: formData, isFormData: true }),
    deleteAccount: () => request("/user/profile", { method: "DELETE" }),

    /* ----------------------------- catalogue ---------------------------- */
    products: async (params: QueryParams = {}): Promise<Paged<Product>> => {
        const json = await request<Product[]>(`/product${toQuery(params)}`);
        return { items: unwrap<Product[]>(json) ?? [], meta: json.meta };
    },
    product: async (id: string): Promise<Product> =>
        unwrap<Product>(await request<Product>(`/product/single/${id}`)),
    productsByCategory: async (categoryId: string): Promise<Product[]> =>
        unwrap<Product[]>(await request<Product[]>(`/product/category/${categoryId}`)) ?? [],
    categories: async (): Promise<Category[]> =>
        unwrap<Category[]>(await request<Category[]>("/category")) ?? [],
    brands: async (): Promise<Brand[]> => unwrap<Brand[]>(await request<Brand[]>("/brand")) ?? [],
    subCategories: async (): Promise<SubCategory[]> =>
        unwrap<SubCategory[]>(await request<SubCategory[]>("/subCategory")) ?? [],

    /* ------------------------------ reviews ----------------------------- */
    reviews: async (productId: string, params: QueryParams = {}): Promise<Paged<Review, ReviewMeta>> => {
        const json = await request<Review[]>(`/product/${productId}/review${toQuery(params)}`);
        return { items: unwrap<Review[]>(json) ?? [], meta: json.meta as ReviewMeta };
    },
    addReview: (productId: string, body: { rating: number; comment?: string }) =>
        request(`/product/${productId}/review`, { method: "POST", body }),
    updateReview: (
        productId: string,
        reviewId: string,
        body: { rating?: number; comment?: string }
    ) => request(`/product/${productId}/review/${reviewId}`, { method: "PATCH", body }),
    removeReview: (productId: string, reviewId: string) =>
        request(`/product/${productId}/review/${reviewId}`, { method: "DELETE" }),

    /* ------------------------------- cart ------------------------------- */
    cart: async (): Promise<Cart> => unwrap<Cart>(await request<Cart>("/cart")),
    addToCart: (body: { productId: string; quantity: number }) =>
        request("/cart", { method: "POST", body }),
    removeFromCart: (productId: string) =>
        request("/cart", { method: "DELETE", body: { productId } }),

    /* ----------------------------- wishlist ----------------------------- */
    wishlist: async (): Promise<Wishlist> => unwrap<Wishlist>(await request<Wishlist>("/wishlist")),
    addToWishlist: (productId: string) => request("/wishlist", { method: "POST", body: { productId } }),
    removeFromWishlist: (productId: string) =>
        request(`/wishlist/${productId}`, { method: "DELETE" }),

    /* ------------------------------ orders ------------------------------ */
    createOrder: (body: {
        address: string;
        phone: string;
        payment: string;
        coupon?: string;
    }) => request<Order>("/order", { method: "POST", body }),
    orders: async (): Promise<Order[]> => unwrap<Order[]>(await request<Order[]>("/order")) ?? [],
    order: async (id: string): Promise<Order> => unwrap<Order>(await request<Order>(`/order/${id}`)),
    cancelOrder: (id: string) => request(`/order/${id}`, { method: "PATCH" }),
};

/** Admin console — every call requires a user with role "admin". */
export const adminApi = {
    stats: async (days = 30): Promise<DashboardStats> =>
        unwrap<DashboardStats>(await request<DashboardStats>(`/admin/stats?days=${days}`)),

    orders: async (params: QueryParams = {}): Promise<Paged<Order>> => {
        const json = await request<Order[]>(`/order/all${toQuery(params)}`);
        return { items: unwrap<Order[]>(json) ?? [], meta: json.meta };
    },
    setOrderStatus: (orderId: string, status: string) =>
        request(`/order/${orderId}/status`, { method: "PATCH", body: { status } }),

    createProduct: (formData: FormData) =>
        request("/product", { method: "POST", body: formData, isFormData: true }),
    updateProduct: (productId: string, formData: FormData) =>
        request(`/product/${productId}`, { method: "PATCH", body: formData, isFormData: true }),
    deleteProduct: (productId: string) => request(`/product/${productId}`, { method: "DELETE" }),

    /* -------------------------------- users -------------------------------- */
    users: async (
        params: QueryParams = {}
    ): Promise<Paged<User, PageMeta & { statistics?: UserStatistics }>> => {
        const json = await request<User[]>(`/user${toQuery(params)}`);
        return {
            items: unwrap<User[]>(json) ?? [],
            meta: json.meta as PageMeta & { statistics?: UserStatistics },
        };
    },
    setUserRole: (userId: string, role: UserRole) =>
        request(`/user/${userId}/role`, { method: "PATCH", body: { role } }),

    /* ------------------------------- reviews ------------------------------- */
    reviews: async (params: QueryParams = {}): Promise<Paged<Review>> => {
        const json = await request<Review[]>(`/admin/reviews${toQuery(params)}`);
        return { items: unwrap<Review[]>(json) ?? [], meta: json.meta };
    },
    deleteReview: (reviewId: string) => request(`/admin/reviews/${reviewId}`, { method: "DELETE" }),

    /* ------------------------------ catalogue ------------------------------ */
    createCategory: (formData: FormData) =>
        request("/category/createCategory", { method: "POST", body: formData, isFormData: true }),
    updateCategory: (categoryId: string, formData: FormData) =>
        request(`/category/${categoryId}`, { method: "PATCH", body: formData, isFormData: true }),
    deleteCategory: (categoryId: string) => request(`/category/${categoryId}`, { method: "DELETE" }),

    createBrand: (formData: FormData) =>
        request("/brand/createBrand", { method: "POST", body: formData, isFormData: true }),
    updateBrand: (brandId: string, formData: FormData) =>
        request(`/brand/${brandId}`, { method: "PATCH", body: formData, isFormData: true }),
    deleteBrand: (brandId: string) => request(`/brand/${brandId}`, { method: "DELETE" }),

    createSubCategory: (categoryId: string, formData: FormData) =>
        request(`/category/${categoryId}/subCategory`, {
            method: "POST",
            body: formData,
            isFormData: true,
        }),
    updateSubCategory: (categoryId: string, subCategoryId: string, formData: FormData) =>
        request(`/category/${categoryId}/subCategory/${subCategoryId}`, {
            method: "PATCH",
            body: formData,
            isFormData: true,
        }),
    deleteSubCategory: (categoryId: string, subCategoryId: string) =>
        request(`/category/${categoryId}/subCategory/${subCategoryId}`, { method: "DELETE" }),

    /* ------------------------------- returns ------------------------------- */
    returns: async (params: QueryParams = {}) => {
        const json = await request<Envelope<ReturnRequest[]>>(`/returns${toQuery(params)}`);
        return { items: unwrap<ReturnRequest[]>(json) ?? [], meta: json.meta };
    },
    decideReturn: (returnId: string, body: { approved: boolean; note?: string }) =>
        request(`/returns/${returnId}/decision`, { method: "POST", body }),
    receiveReturn: (returnId: string) =>
        request(`/returns/${returnId}/receipt`, { method: "POST" }),
    inspectReturn: (
        returnId: string,
        decisions: Array<{ productId: string; disposition: "restock" | "damaged" }>
    ) => request(`/returns/${returnId}/inspection`, { method: "POST", body: { decisions } }),
    refundReturn: (returnId: string, body: { reference?: string; amount?: number }) =>
        request(`/returns/${returnId}/refund`, { method: "POST", body }),

    /* ------------------------------- delivery ------------------------------ */
    shippingZones: async () =>
        unwrap<ShippingZone[]>(await request<Envelope<ShippingZone[]>>("/shipping/zones")) ?? [],
    createShippingZone: (body: Record<string, unknown>) =>
        request("/shipping/zones", { method: "POST", body }),
    updateShippingZone: (zoneId: string, body: Record<string, unknown>) =>
        request(`/shipping/zones/${zoneId}`, { method: "PATCH", body }),
    deleteShippingZone: (zoneId: string) =>
        request(`/shipping/zones/${zoneId}`, { method: "DELETE" }),

    shippingMethods: async () =>
        unwrap<ShippingMethod[]>(await request<Envelope<ShippingMethod[]>>("/shipping/methods")) ??
        [],
    createShippingMethod: (body: Record<string, unknown>) =>
        request("/shipping/methods", { method: "POST", body }),
    updateShippingMethod: (methodId: string, body: Record<string, unknown>) =>
        request(`/shipping/methods/${methodId}`, { method: "PATCH", body }),
    deleteShippingMethod: (methodId: string) =>
        request(`/shipping/methods/${methodId}`, { method: "DELETE" }),

    /* --------------------------------- tax --------------------------------- */
    taxClasses: async () =>
        unwrap<TaxClass[]>(await request<Envelope<TaxClass[]>>("/tax/classes")) ?? [],
    createTaxClass: (body: { name: string; code: string; isDefault?: boolean }) =>
        request("/tax/classes", { method: "POST", body }),
    deleteTaxClass: (taxClassId: string) =>
        request(`/tax/classes/${taxClassId}`, { method: "DELETE" }),

    taxRates: async () => unwrap<TaxRate[]>(await request<Envelope<TaxRate[]>>("/tax/rates")) ?? [],
    createTaxRate: (body: Record<string, unknown>) =>
        request("/tax/rates", { method: "POST", body }),
    updateTaxRate: (rateId: string, body: Record<string, unknown>) =>
        request(`/tax/rates/${rateId}`, { method: "PATCH", body }),
    deleteTaxRate: (rateId: string) => request(`/tax/rates/${rateId}`, { method: "DELETE" }),

    /* ------------------------------- settings ------------------------------ */
    settings: async (group?: string) =>
        unwrap<Setting[]>(
            await request<Envelope<Setting[]>>(`/settings${group ? `?group=${group}` : ""}`)
        ) ?? [],
    updateSetting: (key: string, value: unknown) =>
        request(`/settings/${key}`, { method: "PATCH", body: { value } }),
    resetSetting: (key: string) => request(`/settings/${key}`, { method: "DELETE" }),

    /* ------------------------------ gift cards ----------------------------- */
    giftCards: async (params: QueryParams = {}) => {
        const json = await request<Envelope<GiftCard[]>>(`/giftcard${toQuery(params)}`);
        return { items: unwrap<GiftCard[]>(json) ?? [], meta: json.meta };
    },
    issueGiftCard: (body: {
        amount: number;
        currency?: string;
        issuedTo?: string;
        expiresAt?: string;
    }) =>
        request<{ data: { id: string; last4: string; amount: number }; code: string }>("/giftcard", {
            method: "POST",
            body,
        }),
    deactivateGiftCard: (giftCardId: string) =>
        request(`/giftcard/${giftCardId}`, { method: "DELETE" }),

    /* -------------------------------- reports ------------------------------ */
    salesReport: async (days = 30) =>
        unwrap<{ days: number; summary: SalesSummary; series: SalesPoint[] }>(
            await request<Envelope<{ days: number; summary: SalesSummary; series: SalesPoint[] }>>(
                `/report/sales?days=${days}`
            )
        ),
    topProducts: async (days = 30) =>
        unwrap<Array<Record<string, unknown>>>(
            await request<Envelope<Array<Record<string, unknown>>>>(`/report/products?days=${days}`)
        ) ?? [],
    topCustomers: async (days = 30) =>
        unwrap<Array<Record<string, unknown>>>(
            await request<Envelope<Array<Record<string, unknown>>>>(`/report/customers?days=${days}`)
        ) ?? [],
    salesByCategory: async (days = 30) =>
        unwrap<Array<Record<string, unknown>>>(
            await request<Envelope<Array<Record<string, unknown>>>>(
                `/report/categories?days=${days}`
            )
        ) ?? [],

    /* --------------------------------- audit ------------------------------- */
    auditLogs: async (params: QueryParams = {}) => {
        const json = await request<Envelope<AuditLog[]>>(`/audit${toQuery(params)}`);
        return { items: unwrap<AuditLog[]>(json) ?? [], meta: json.meta };
    },

    /* ---------------------------- notifications ---------------------------- */
    notificationHistory: async (params: QueryParams = {}) => {
        const json = await request<Envelope<AppNotification[]>>(
            `/notification/history${toQuery(params)}`
        );
        return { items: unwrap<AppNotification[]>(json) ?? [], meta: json.meta };
    },

    /* ------------------------------- journal ------------------------------- */
    posts: async (params: QueryParams = {}) => {
        const json = await request<Envelope<Post[]>>(`/post/all${toQuery(params)}`);
        return { items: unwrap<Post[]>(json) ?? [], meta: json.meta };
    },
    createPost: (formData: FormData) =>
        request("/post", { method: "POST", body: formData, isFormData: true }),
    updatePost: (postId: string, formData: FormData) =>
        request(`/post/${postId}`, { method: "PATCH", body: formData, isFormData: true }),
    deletePost: (postId: string) => request(`/post/${postId}`, { method: "DELETE" }),

    /* ------------------------------- coupons ------------------------------- */
    coupons: async (): Promise<Coupon[]> => unwrap<Coupon[]>(await request<Coupon[]>("/coupon")) ?? [],
    createCoupon: (body: { discount: number; expiredAt: string }) =>
        request("/coupon", { method: "POST", body }),
    updateCoupon: (code: string, body: { discount?: number; expiredAt?: string }) =>
        request(`/coupon/${code}`, { method: "PATCH", body }),
    deleteCoupon: (code: string) => request(`/coupon/${code}`, { method: "DELETE" }),
};

export default api;
