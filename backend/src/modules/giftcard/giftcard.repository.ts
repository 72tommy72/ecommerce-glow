import { Types } from "mongoose";
import { BaseRepository } from "../../shared/baseRepository.js";
import {
    GiftCard,
    GiftCardTransaction,
    type IGiftCard,
    type IGiftCardTransaction,
} from "./giftcard.model.js";

class GiftCardRepository extends BaseRepository<IGiftCard> {
    constructor() {
        super(GiftCard);
    }

    findByHash(codeHash: string) {
        return this.findOne({ codeHash });
    }

    findPage({ skip, limit }: { skip: number; limit: number }) {
        return this.find(
            {},
            { skip, limit, sort: { createdAt: -1 }, populate: [{ path: "issuedTo", select: "userName email" }] }
        );
    }
}

class GiftCardTransactionRepository extends BaseRepository<IGiftCardTransaction> {
    constructor() {
        super(GiftCardTransaction);
    }

    async balanceFor(giftCardId: string): Promise<number> {
        const [row] = await this.model.aggregate<{ total: number }>([
            { $match: { giftCard: new Types.ObjectId(giftCardId) } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
        ]);

        return row?.total ?? 0;
    }

    findForCard(giftCardId: string) {
        return this.find({ giftCard: giftCardId }, { sort: { createdAt: -1 } });
    }
}

export const giftCardRepository = new GiftCardRepository();
export const giftCardTransactionRepository = new GiftCardTransactionRepository();
