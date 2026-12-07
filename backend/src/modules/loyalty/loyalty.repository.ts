import { Types } from "mongoose";
import { BaseRepository } from "../../shared/baseRepository.js";
import { LoyaltyTransaction, type ILoyaltyTransaction } from "./loyalty.model.js";

class LoyaltyRepository extends BaseRepository<ILoyaltyTransaction> {
    constructor() {
        super(LoyaltyTransaction);
    }

    /** The balance is derived, never stored. */
    async balanceFor(userId: string): Promise<number> {
        const [row] = await this.model.aggregate<{ total: number }>([
            { $match: { user: new Types.ObjectId(userId) } },
            { $group: { _id: null, total: { $sum: "$points" } } },
        ]);

        return row?.total ?? 0;
    }

    findForUser(userId: string, { skip, limit }: { skip: number; limit: number }) {
        return this.find({ user: userId }, { skip, limit, sort: { createdAt: -1 } });
    }
}

export const loyaltyRepository = new LoyaltyRepository();
