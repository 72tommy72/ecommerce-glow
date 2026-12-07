import { AppError } from "../../shared/appError.js";
import { ORDER_STATUS } from "../../shared/constants.js";
import { env } from "../../config/env.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta, PaginationInput } from "../../shared/types.js";
import { productRepository } from "../product/product.repository.js";
import { orderRepository } from "../order/order.repository.js";
import type { UserDocument } from "../user/user.model.js";
import { reviewRepository, type RatingBreakdown, type RatingStats } from "./review.repository.js";
import type { ReviewDocument } from "./review.model.js";
import { PERMISSIONS, roleHas } from "../../shared/permissions.js";

/** Statuses that do not count as a real purchase. */
const NON_PURCHASE_STATUSES = [ORDER_STATUS.CANCELED, ORDER_STATUS.REFUNDED];

const assertProductExists = async (productId: ObjectIdLike): Promise<void> => {
    const product = await productRepository.findById(productId);
    if (!product) throw AppError.notFound("Product not found");
};

/** Did this user ever order this product? */
const hasPurchased = async (userId: ObjectIdLike, productId: ObjectIdLike): Promise<boolean> => {
    const order = await orderRepository.exists({
        user: userId,
        "products.productId": productId,
        status: { $nin: NON_PURCHASE_STATUSES },
    });

    return Boolean(order);
};

/**
 * Recalculates `averageRating` / `totalReviews` on the product document.
 * Called after every write so the numbers can never drift.
 */
const syncProductRating = async (productId: ObjectIdLike): Promise<RatingStats> => {
    const stats = await reviewRepository.aggregateProductRating(productId);
    await productRepository.findByIdAndUpdate(productId, stats);
    return stats;
};

export interface CreateReviewInput {
    productId: ObjectIdLike;
    userId: ObjectIdLike;
    rating: number;
    comment?: string;
}

const createReview = async ({
    productId,
    userId,
    rating,
    comment,
}: CreateReviewInput): Promise<{ review: ReviewDocument; stats: RatingStats }> => {
    await assertProductExists(productId);

    const existingReview = await reviewRepository.findByProductAndUser(productId, userId);
    if (existingReview) {
        throw AppError.conflict("you have already reviewed this product");
    }

    const review = (await reviewRepository.create({
        productId,
        userId,
        rating,
        comment,
        isVerifiedPurchase: await hasPurchased(userId, productId),
    })) as ReviewDocument;

    const stats = await syncProductRating(productId);

    return { review, stats };
};

export interface UpdateReviewInput {
    reviewId: ObjectIdLike;
    productId: ObjectIdLike;
    userId: ObjectIdLike;
    rating?: number;
    comment?: string;
}

const updateReview = async ({
    reviewId,
    productId,
    userId,
    rating,
    comment,
}: UpdateReviewInput): Promise<{ review: ReviewDocument; stats: RatingStats }> => {
    const review = await reviewRepository.findById(reviewId);
    if (!review || review.productId.toString() !== productId.toString()) {
        throw AppError.notFound("Review not found");
    }

    if (review.userId.toString() !== userId.toString()) {
        throw AppError.forbidden("not authorized");
    }

    if (rating !== undefined) review.rating = rating;
    if (comment !== undefined) review.comment = comment;
    await review.save();

    const stats = await syncProductRating(productId);

    return { review, stats };
};

const deleteReview = async ({
    reviewId,
    productId,
    user,
}: {
    reviewId: ObjectIdLike;
    productId: ObjectIdLike;
    user: UserDocument;
}): Promise<RatingStats> => {
    const review = await reviewRepository.findById(reviewId);
    if (!review || review.productId.toString() !== productId.toString()) {
        throw AppError.notFound("Review not found");
    }

    const isOwner = review.userId.toString() === user._id.toString();
    if (!isOwner && !roleHas(user.role, PERMISSIONS.REVIEW_MODERATE)) {
        throw AppError.forbidden("not authorized");
    }

    await reviewRepository.findByIdAndDelete(reviewId);
    return syncProductRating(productId);
};

export interface ReviewListResult {
    reviews: ReviewDocument[];
    meta: PageMeta & { averageRating: number; breakdown: RatingBreakdown };
}

const listReviews = async ({
    productId,
    page,
    limit,
}: PaginationInput & { productId: ObjectIdLike }): Promise<ReviewListResult> => {
    await assertProductExists(productId);

    const pageSize = resolvePageSize(limit, env.pagination.reviewsPerPage);
    const currentPage = resolvePage(page);

    const [reviews, total, breakdown, stats] = await Promise.all([
        reviewRepository.findByProduct(productId, {
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }),
        reviewRepository.countByProduct(productId),
        reviewRepository.ratingBreakdown(productId),
        reviewRepository.aggregateProductRating(productId),
    ]);

    return {
        reviews,
        meta: {
            ...buildPageMeta(currentPage, pageSize, total),
            averageRating: stats.averageRating,
            breakdown,
        },
    };
};

export const reviewService = {
    createReview,
    updateReview,
    deleteReview,
    listReviews,
    syncProductRating,
};
