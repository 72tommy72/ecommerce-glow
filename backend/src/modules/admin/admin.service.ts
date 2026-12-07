import { AppError } from "../../shared/appError.js";
import { env } from "../../config/env.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta, PaginationInput } from "../../shared/types.js";
import { orderRepository, type RevenuePoint } from "../order/order.repository.js";
import { productRepository } from "../product/product.repository.js";
import { reviewRepository } from "../review/review.repository.js";
import { reviewService } from "../review/review.service.js";
import { userRepository } from "../user/user.repository.js";
import type { ReviewDocument } from "../review/review.model.js";

const DEFAULT_RANGE_DAYS = 30;
const RECENT_ORDERS_LIMIT = 5;
const TOP_PRODUCTS_LIMIT = 5;
const DEFAULT_PAGE_SIZE = 20;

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
    topProducts: unknown[];
    recentOrders: unknown[];
    rangeDays: number;
}

/**
 * Read-only aggregation for the admin dashboard.
 * This module owns no collection of its own — it only composes the
 * repositories of the other modules.
 */
const getDashboardStats = async ({ days }: { days?: unknown } = {}): Promise<DashboardStats> => {
    const rangeDays = Math.min(Math.max(Number(days) || DEFAULT_RANGE_DAYS, 1), 365);

    const [revenue, ordersByStatus, revenueSeries, recentOrders, topProducts, products, users, reviews] =
        await Promise.all([
            orderRepository.revenueSummary(),
            orderRepository.countByStatus(),
            orderRepository.revenueSeries(rangeDays),
            orderRepository.findAllDetailed({ limit: RECENT_ORDERS_LIMIT }),
            productRepository.findTopSelling(TOP_PRODUCTS_LIMIT),
            productRepository.countDocuments(),
            userRepository.countActive(),
            reviewRepository.countDocuments(),
        ]);

    return {
        totals: {
            revenue: revenue.revenue,
            orders: revenue.orders,
            products,
            users,
            reviews,
        },
        ordersByStatus,
        revenueSeries,
        topProducts,
        recentOrders,
        rangeDays,
    };
};

/** Moderation feed — every review in the store, newest first. */
const listReviews = async ({
    page,
    limit,
    rating,
}: PaginationInput & { rating?: unknown } = {}): Promise<{
    reviews: ReviewDocument[];
    meta: PageMeta;
}> => {
    const pageSize = resolvePageSize(limit, DEFAULT_PAGE_SIZE);
    const currentPage = resolvePage(page);

    const filter: Record<string, unknown> = {};
    if (rating) filter.rating = Number(rating);

    const [reviews, total] = await Promise.all([
        reviewRepository.findAllDetailed({
            filter,
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }),
        reviewRepository.countDocuments(filter),
    ]);

    return { reviews, meta: buildPageMeta(currentPage, pageSize, total) };
};

const deleteReview = async (reviewId: ObjectIdLike): Promise<Record<string, unknown>> => {
    const review = await reviewRepository.findById(reviewId);
    if (!review) throw AppError.notFound("Review not found");

    await reviewRepository.findByIdAndDelete(reviewId);
    await reviewService.syncProductRating(review.productId);

    // returned so the caller can record what was removed
    return {
        rating: review.rating,
        comment: review.comment,
        productId: String(review.productId),
        userId: String(review.userId),
    };
};

export const adminService = { getDashboardStats, listReviews, deleteReview };
