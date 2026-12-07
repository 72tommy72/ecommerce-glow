import type { FilterQuery } from "mongoose";
import { BaseRepository } from "../../shared/baseRepository.js";
import { ORDER_STATUS } from "../../shared/constants.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { OrderModel, type IOrder } from "./order.model.js";

/** Orders that must not be counted as revenue. */
const VOID_STATUSES = [ORDER_STATUS.CANCELED, ORDER_STATUS.REFUNDED];

/** Order total after the coupon discount, computed inside mongo. */
const NET_PRICE = {
    $subtract: [
        "$price",
        {
            $divide: [{ $multiply: ["$price", { $ifNull: ["$coupon.discount", 0] }] }, 100],
        },
    ],
};

export interface RevenueSummary {
    revenue: number;
    orders: number;
}

export interface RevenuePoint {
    date: string;
    revenue: number;
    orders: number;
}

/*
 * Deliberately declared without the virtual.
 *
 * Order has no instance methods — only `finalPrice`, a virtual — and every
 * service boundary already casts to `OrderDocument`. Naming `IOrderVirtuals`
 * here moved it into mongoose's *virtuals* generic, where this version does not
 * surface it as a property, while `OrderDocument` spells it in the *overrides*
 * slot, where it does. The two became unrelated types and the casts stopped
 * being a downcast.
 *
 * Leaving the generic off restores the shape that compiled cleanly: the
 * repository returns the plain hydrated document, and the cast to
 * `OrderDocument` widens it to include the virtual, which mongoose attaches at
 * runtime regardless.
 */
class OrderRepository extends BaseRepository<IOrder> {
    constructor() {
        super(OrderModel);
    }

    findByUser(userId: ObjectIdLike) {
        return this.find({ user: userId }, { sort: { createdAt: -1 } });
    }

    /** Admin listing with the customer attached. */
    findAllDetailed({
        filter = {},
        skip,
        limit,
    }: { filter?: FilterQuery<IOrder>; skip?: number; limit?: number } = {}) {
        return this.find(filter, {
            skip,
            limit,
            sort: { createdAt: -1 },
            populate: { path: "user", select: "userName email" },
        });
    }

    async revenueSummary(): Promise<RevenueSummary> {
        const [row] = await OrderModel.aggregate<{ revenue: number; orders: number }>([
            { $match: { status: { $nin: VOID_STATUSES } } },
            { $group: { _id: null, revenue: { $sum: NET_PRICE }, orders: { $sum: 1 } } },
        ]);

        return {
            revenue: Math.round((row?.revenue ?? 0) * 100) / 100,
            orders: row?.orders ?? 0,
        };
    }

    async countByStatus(): Promise<Record<string, number>> {
        const rows = await OrderModel.aggregate<{ _id: string; count: number }>([
            { $group: { _id: "$status", count: { $sum: 1 } } },
        ]);

        return rows.reduce<Record<string, number>>(
            (acc, row) => ({ ...acc, [row._id]: row.count }),
            {}
        );
    }

    /** Daily revenue for the dashboard chart. */
    revenueSeries(days: number): Promise<RevenuePoint[]> {
        const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

        return OrderModel.aggregate<RevenuePoint>([
            { $match: { createdAt: { $gte: from }, status: { $nin: VOID_STATUSES } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    revenue: { $sum: NET_PRICE },
                    orders: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, date: "$_id", revenue: { $round: ["$revenue", 2] }, orders: 1 } },
        ]);
    }
}

export const orderRepository = new OrderRepository();
