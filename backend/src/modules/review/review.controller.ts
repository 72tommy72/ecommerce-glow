import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { reviewService } from "./review.service.js";

export const createReview = asyncHandler(async (req, res) => {
    const { review, stats } = await reviewService.createReview({
        productId: req.params.productId,
        userId: requireUser(req)._id,
        rating: req.body.rating,
        comment: req.body.comment,
    });

    return res.status(201).json({ success: true, data: review, stats });
});

export const updateReview = asyncHandler(async (req, res) => {
    const { review, stats } = await reviewService.updateReview({
        reviewId: req.params.reviewId,
        productId: req.params.productId,
        userId: requireUser(req)._id,
        rating: req.body.rating,
        comment: req.body.comment,
    });

    return res.status(200).json({ success: true, data: review, stats });
});

export const deleteReview = asyncHandler(async (req, res) => {
    const stats = await reviewService.deleteReview({
        reviewId: req.params.reviewId,
        productId: req.params.productId,
        user: requireUser(req),
    });

    return res.status(200).json({
        success: true,
        message: "review deleted successfully",
        stats,
    });
});

export const allReviews = asyncHandler(async (req, res) => {
    const { reviews, meta } = await reviewService.listReviews({
        productId: req.params.productId,
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: reviews, meta });
});
