import { BaseRepository } from "../../shared/baseRepository.js";
import { ReturnRequest, type IReturnRequest } from "./returns.model.js";

const DETAIL_POPULATE = [
    { path: "user", select: "userName email" },
    { path: "order", select: "status finalPrice createdAt" },
];

class ReturnsRepository extends BaseRepository<IReturnRequest> {
    constructor() {
        super(ReturnRequest);
    }

    findDetailed(returnId: string) {
        return this.findById(returnId, { populate: DETAIL_POPULATE });
    }

    findPage({
        filter = {},
        skip,
        limit,
    }: {
        filter?: Record<string, unknown>;
        skip: number;
        limit: number;
    }) {
        return this.find(filter, { skip, limit, sort: { createdAt: -1 }, populate: DETAIL_POPULATE });
    }

    /** Everything already claimed against an order, to cap further requests. */
    findOpenForOrder(orderId: string) {
        return this.find({
            order: orderId,
            status: { $ne: "rejected" },
        });
    }
}

export const returnsRepository = new ReturnsRepository();
