import { Types, type FilterQuery, type SortOrder } from "mongoose";
import { BaseRepository } from "../../shared/baseRepository.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { Review, type IReview } from "./review.model.js";

export interface RatingStats {
    averageRating: number;
    totalReviews: number;
}

export type RatingBreakdown = Record<1 | 2 | 3 | 4 | 5, number>;

class ReviewRepository extends BaseRepository<IReview> {
    constructor() {
        super(Review);
    }

    findByProduct(
        productId: ObjectIdLike,
        {
            skip,
            limit,
            sort = { createdAt: -1 },
        }: { skip?: number; limit?: number; sort?: Record<string, SortOrder> } = {}
    ) {
        return this.find(
            { productId },
            {
                skip,
                limit,
                sort,
                populate: { path: "userId", select: "userName profileImage" },
            }
        );
    }

    /** Moderation listing: every review, newest first. */
    findAllDetailed({
        filter = {},
        skip,
        limit,
    }: { filter?: FilterQuery<IReview>; skip?: number; limit?: number } = {}) {
        return this.find(filter, {
            skip,
            limit,
            sort: { createdAt: -1 },
            populate: [
                { path: "userId", select: "userName profileImage" },
                { path: "productId", select: "name defaultImage" },
            ],
        });
    }

    countByProduct(productId: ObjectIdLike): Promise<number> {
        return this.countDocuments({ productId });
    }

    findByProductAndUser(productId: ObjectIdLike, userId: ObjectIdLike) {
        return this.findOne({ productId, userId });
    }

    deleteByProduct(productId: ObjectIdLike) {
        return this.deleteMany({ productId });
    }

    /** How many reviews sit on each star value — powers the summary bar chart. */
    async ratingBreakdown(productId: ObjectIdLike): Promise<RatingBreakdown> {
        const rows = await Review.aggregate<{ _id: number; count: number }>([
            { $match: { productId: new Types.ObjectId(String(productId)) } },
            { $group: { _id: "$rating", count: { $sum: 1 } } },
        ]);

        const breakdown: RatingBreakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        rows.forEach((row) => {
            breakdown[row._id as 1 | 2 | 3 | 4 | 5] = row.count;
        });

        return breakdown;
    }

    /** Aggregates the rating stats of a single product. */
    async aggregateProductRating(productId: ObjectIdLike): Promise<RatingStats> {
        const [stats] = await Review.aggregate<{ averageRating: number; totalReviews: number }>([
            { $match: { productId: new Types.ObjectId(String(productId)) } },
            {
                $group: {
                    _id: "$productId",
                    averageRating: { $avg: "$rating" },
                    totalReviews: { $sum: 1 },
                },
            },
        ]);

        if (!stats) return { averageRating: 0, totalReviews: 0 };

        return {
            averageRating: Math.round(stats.averageRating * 10) / 10,
            totalReviews: stats.totalReviews,
        };
    }
}

export const reviewRepository = new ReviewRepository();
