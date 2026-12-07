import { Types } from "mongoose";
import { Product } from "../product/product.model.js";
import { Category } from "../category/category.model.js";
import { Brand } from "../brand/brand.model.js";

/**
 * Search over the product catalogue.
 *
 * This is the Postgres-FTS-equivalent stage of the design: a text index on the
 * collection, good to a few hundred thousand documents. A dedicated engine is
 * justified by typo tolerance and facet counts at scale — not by the word
 * "search".
 */
export interface SearchFilters {
    keyword?: string;
    category?: string;
    brand?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    inStock?: boolean;
}

export interface Facet {
    _id: string;
    name?: string;
    count: number;
}

const buildMatch = (filters: SearchFilters, omit?: keyof SearchFilters) => {
    const match: Record<string, unknown> = {};

    if (filters.keyword) match.$text = { $search: filters.keyword };
    if (filters.category && omit !== "category") {
        match.category = new Types.ObjectId(filters.category);
    }
    if (filters.brand && omit !== "brand") match.brand = new Types.ObjectId(filters.brand);
    if (filters.minRating) match.averageRating = { $gte: filters.minRating };
    if (filters.inStock) match.availableItems = { $gt: 0 };

    if (omit !== "minPrice" && (filters.minPrice != null || filters.maxPrice != null)) {
        const price: Record<string, number> = {};
        if (filters.minPrice != null) price.$gte = filters.minPrice;
        if (filters.maxPrice != null) price.$lte = filters.maxPrice;
        match.price = price;
    }

    return match;
};

/**
 * Facet counts exclude their own dimension from the filter.
 *
 * That is what keeps "Lighting (12)" visible after Lighting has been selected —
 * counting with the facet applied would show every other option as zero.
 */
const facetsFor = async (filters: SearchFilters) => {
    const [categories, brands] = await Promise.all([
        Product.aggregate<Facet>([
            { $match: buildMatch(filters, "category") },
            { $group: { _id: "$category", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 20 },
        ]),
        Product.aggregate<Facet>([
            { $match: buildMatch(filters, "brand") },
            { $group: { _id: "$brand", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 20 },
        ]),
    ]);

    const [categoryNames, brandNames] = await Promise.all([
        Category.find({ _id: { $in: categories.map((facet) => facet._id) } }, "name").lean(),
        Brand.find({ _id: { $in: brands.map((facet) => facet._id) } }, "name").lean(),
    ]);

    const nameOf = (rows: Array<{ _id: unknown; name: string }>, id: unknown) =>
        rows.find((row) => String(row._id) === String(id))?.name;

    return {
        categories: categories.map((facet) => ({ ...facet, name: nameOf(categoryNames, facet._id) })),
        brands: brands.map((facet) => ({ ...facet, name: nameOf(brandNames, facet._id) })),
    };
};

const priceRange = async (filters: SearchFilters) => {
    const [row] = await Product.aggregate<{ min: number; max: number }>([
        { $match: buildMatch(filters, "minPrice") },
        { $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } },
    ]);

    return { min: row?.min ?? 0, max: row?.max ?? 0 };
};

const SORTS: Record<string, Record<string, 1 | -1>> = {
    relevance: { score: -1 },
    newest: { createdAt: -1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    rating: { averageRating: -1 },
    bestselling: { soldItems: -1 },
};

const search = async ({
    filters,
    sort = "relevance",
    page = 1,
    limit = 20,
}: {
    filters: SearchFilters;
    sort?: string;
    page?: number;
    limit?: number;
}) => {
    const match = buildMatch(filters);
    const skip = (page - 1) * limit;

    // Relevance only means something when there is a query to be relevant to.
    const useScore = sort === "relevance" && Boolean(filters.keyword);
    const sortSpec = useScore ? { score: { $meta: "textScore" } } : SORTS[sort] ?? SORTS.newest;

    const query = Product.find(match, useScore ? { score: { $meta: "textScore" } } : undefined)
        .sort(sortSpec as never)
        .skip(skip)
        .limit(limit)
        .populate("category", "name")
        .populate("brand", "name");

    const [items, total, facets, range] = await Promise.all([
        query.lean(),
        Product.countDocuments(match),
        facetsFor(filters),
        priceRange(filters),
    ]);

    return {
        items,
        facets,
        priceRange: range,
        meta: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
};

/** Prefix completion across products, categories and brands. */
const suggest = async (term: string, limit = 8) => {
    if (term.trim().length < 2) return { products: [], categories: [], brands: [] };

    const prefix = new RegExp(`^${term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");

    const [products, categories, brands] = await Promise.all([
        Product.find({ name: prefix }, "name slug defaultImage price")
            .sort({ soldItems: -1 })
            .limit(limit)
            .lean(),
        Category.find({ name: prefix }, "name slug").limit(5).lean(),
        Brand.find({ name: prefix }, "name slug").limit(5).lean(),
    ]);

    return { products, categories, brands };
};

export const searchService = { search, suggest };
