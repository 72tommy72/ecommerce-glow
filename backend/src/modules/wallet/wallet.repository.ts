import { Types } from "mongoose";
import { BaseRepository } from "../../shared/baseRepository.js";
import { WalletTransaction, type IWalletTransaction } from "./wallet.model.js";

class WalletRepository extends BaseRepository<IWalletTransaction> {
    constructor() {
        super(WalletTransaction);
    }

    async balanceFor(userId: string): Promise<number> {
        const [row] = await this.model.aggregate<{ total: number }>([
            { $match: { user: new Types.ObjectId(userId) } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
        ]);

        return row?.total ?? 0;
    }

    findForUser(userId: string, { skip, limit }: { skip: number; limit: number }) {
        return this.find({ user: userId }, { skip, limit, sort: { createdAt: -1 } });
    }
}

export const walletRepository = new WalletRepository();
