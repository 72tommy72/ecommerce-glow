import { asyncHandler } from "../../shared/asyncHandler.js";
import { searchService } from "./search.service.js";

export const searchProducts = asyncHandler(async (req, res) => {
    const result = await searchService.search({
        filters: {
            keyword: req.query.keyword as string | undefined,
            category: req.query.category as string | undefined,
            brand: req.query.brand as string | undefined,
            minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
            maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
            minRating: req.query.minRating ? Number(req.query.minRating) : undefined,
            inStock: req.query.inStock === "true",
        },
        sort: (req.query.sort as string) ?? "relevance",
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
    });

    return res.status(200).json({ success: true, ...result });
});

export const suggestions = asyncHandler(async (req, res) => {
    const result = await searchService.suggest(req.query.q as string);

    return res.status(200).json({ success: true, data: result });
});
