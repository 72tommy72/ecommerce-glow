import { Types } from "mongoose";
import { OrderModel } from "../order/order.model.js";
import { Product } from "../product/product.model.js";
import { User } from "../user/user.model.js";
import { ORDER_STATUS } from "../../shared/constants.js";

/**
 * Reporting aggregations.
 *
 * These read the live collections, which is acceptable at this size and is the
 * thing to move first when it stops being: the design calls for pre-aggregated
 * snapshots on a schedule, because a dashboard that runs GROUP BY over orders
 * is how a dashboard takes down checkout.
 */
const REVENUE_STATUSES = [ORDER_STATUS.PLACED, ORDER_STATUS.SHIPPED, ORDER_STATUS.DELIVERED];

const since = (days: number): Date => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

/** Revenue and order count per day, with empty days filled in. */
const salesOverTime = async (days: number) => {
    const from = since(days);

    const rows = await OrderModel.aggregate<{ _id: string; revenue: number; orders: number }>([
        { $match: { createdAt: { $gte: from }, status: { $in: REVENUE_STATUSES } } },
        {
            $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                revenue: { $sum: "$price" },
                orders: { $sum: 1 },
            },
        },
        { $sort: { _id: 1 } },
    ]);

    // A chart with gaps lies about the shape of the trend, so zero days are
    // filled rather than skipped.
    const byDate = new Map(rows.map((row) => [row._id, row]));
    const series: Array<{ date: string; revenue: number; orders: number }> = [];

    for (let offset = days - 1; offset >= 0; offset -= 1) {
        const date = new Date(Date.now() - offset * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);
        const row = byDate.get(date);
        series.push({ date, revenue: row?.revenue ?? 0, orders: row?.orders ?? 0 });
    }

    return series;
};

const topProducts = async (days: number, limit = 10) => {
    const from = since(days);

    return OrderModel.aggregate([
        { $match: { createdAt: { $gte: from }, status: { $in: REVENUE_STATUSES } } },
        { $unwind: "$products" },
        {
            $group: {
                _id: "$products.productId",
                name: { $first: "$products.name" },
                units: { $sum: "$products.quantity" },
                revenue: { $sum: "$products.totalPrice" },
            },
        },
        { $sort: { units: -1 } },
        { $limit: limit },
    ]);
};

const topCustomers = async (days: number, limit = 10) => {
    const from = since(days);

    return OrderModel.aggregate([
        { $match: { createdAt: { $gte: from }, status: { $in: REVENUE_STATUSES } } },
        { $group: { _id: "$user", orders: { $sum: 1 }, spend: { $sum: "$price" } } },
        { $sort: { spend: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: "users",
                localField: "_id",
                foreignField: "_id",
                as: "user",
                pipeline: [{ $project: { userName: 1, email: 1 } }],
            },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
    ]);
};

const salesByCategory = async (days: number) => {
    const from = since(days);

    return OrderModel.aggregate([
        { $match: { createdAt: { $gte: from }, status: { $in: REVENUE_STATUSES } } },
        { $unwind: "$products" },
        {
            $lookup: {
                from: "products",
                localField: "products.productId",
                foreignField: "_id",
                as: "product",
                pipeline: [{ $project: { category: 1 } }],
            },
        },
        { $unwind: "$product" },
        {
            $group: {
                _id: "$product.category",
                units: { $sum: "$products.quantity" },
                revenue: { $sum: "$products.totalPrice" },
            },
        },
        { $sort: { revenue: -1 } },
        {
            $lookup: {
                from: "categories",
                localField: "_id",
                foreignField: "_id",
                as: "category",
                pipeline: [{ $project: { name: 1 } }],
            },
        },
        { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    ]);
};

/** Headline numbers with a comparison against the preceding equal window. */
const summary = async (days: number) => {
    const from = since(days);
    const previousFrom = since(days * 2);

    const [current, previous, customers, lowStock] = await Promise.all([
        OrderModel.aggregate<{ revenue: number; orders: number }>([
            { $match: { createdAt: { $gte: from }, status: { $in: REVENUE_STATUSES } } },
            { $group: { _id: null, revenue: { $sum: "$price" }, orders: { $sum: 1 } } },
        ]),
        OrderModel.aggregate<{ revenue: number; orders: number }>([
            {
                $match: {
                    createdAt: { $gte: previousFrom, $lt: from },
                    status: { $in: REVENUE_STATUSES },
                },
            },
            { $group: { _id: null, revenue: { $sum: "$price" }, orders: { $sum: 1 } } },
        ]),
        User.countDocuments({ createdAt: { $gte: from }, isDeleted: { $ne: true } }),
        Product.countDocuments({ availableItems: { $lte: 5 } }),
    ]);

    const now = current[0] ?? { revenue: 0, orders: 0 };
    const before = previous[0] ?? { revenue: 0, orders: 0 };

    const change = (a: number, b: number) =>
        b === 0 ? (a > 0 ? 100 : 0) : Math.round(((a - b) / b) * 100);

    return {
        revenue: now.revenue,
        orders: now.orders,
        newCustomers: customers,
        lowStockProducts: lowStock,
        averageOrderValue: now.orders ? Math.round(now.revenue / now.orders) : 0,
        change: {
            revenue: change(now.revenue, before.revenue),
            orders: change(now.orders, before.orders),
        },
    };
};

/**
 * Products frequently bought together, from order lines.
 *
 * Co-purchase counts capture most of the value of a recommender, and they are
 * a GROUP BY rather than a model. Start here; reach for embeddings when this
 * demonstrably runs out.
 */
const alsoBought = async (productId: string, limit = 6) => {
    const objectId = new Types.ObjectId(productId);

    return OrderModel.aggregate([
        { $match: { "products.productId": objectId } },
        { $unwind: "$products" },
        { $match: { "products.productId": { $ne: objectId } } },
        { $group: { _id: "$products.productId", together: { $sum: 1 } } },
        { $sort: { together: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: "products",
                localField: "_id",
                foreignField: "_id",
                as: "product",
                pipeline: [
                    { $match: { availableItems: { $gt: 0 } } },
                    { $project: { name: 1, price: 1, discount: 1, defaultImage: 1, averageRating: 1 } },
                ],
            },
        },
        { $unwind: "$product" },
    ]);
};

export const reportService = {
    summary,
    salesOverTime,
    topProducts,
    topCustomers,
    salesByCategory,
    alsoBought,
};
