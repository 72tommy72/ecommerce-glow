import { BaseRepository } from "../../shared/baseRepository.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { User, type IUser , type IUserMethods } from "./user.model.js";
import type { AuthProvider } from "../../shared/constants.js";

export interface UserStatistics {
    total: number;
    online: number;
    newThisWeek: number;
    unconfirmed: number;
}

class UserRepository extends BaseRepository<IUser, Record<string, never>, IUserMethods> {
    constructor() {
        super(User);
    }

    findByEmail(email: string) {
        return this.findOne({ email, isDeleted: { $ne: true } });
    }

    findByProvider(name: AuthProvider, id: string) {
        return this.findOne({
            providers: { $elemMatch: { name, id } },
            isDeleted: { $ne: true },
        });
    }

    findByActivationCode(activationCode: string) {
        return this.findOne({ activationCode });
    }

    existsByUserName(userName: string) {
        return this.exists({ userName });
    }

    /** Confirms the account and drops the used activation code. */
    confirmByActivationCode(activationCode: string) {
        return this.findOneAndUpdate(
            { activationCode },
            { isConfirmed: true, $unset: { activationCode: 1 } },
            { new: true }
        );
    }

    listUsers({ skip, limit }: { skip?: number; limit?: number } = {}) {
        return this.find(
            { isDeleted: { $ne: true } },
            {
                skip,
                limit,
                sort: { createdAt: -1 },
                select: "-password -activationCode -forgetCode",
            }
        );
    }

    countActive(): Promise<number> {
        return this.countDocuments({ isDeleted: { $ne: true } });
    }

    updateById(id: ObjectIdLike, update: Record<string, unknown>) {
        return this.findByIdAndUpdate(id, update);
    }

    /** Headline numbers for the user management screen. */
    async statistics(): Promise<UserStatistics> {
        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const notDeleted = { isDeleted: { $ne: true } };

        const [total, online, newThisWeek, unconfirmed] = await Promise.all([
            this.countDocuments(notDeleted),
            this.countDocuments({ ...notDeleted, status: "online" }),
            this.countDocuments({ ...notDeleted, createdAt: { $gte: weekAgo } }),
            this.countDocuments({ ...notDeleted, isConfirmed: false }),
        ]);

        return { total, online, newThisWeek, unconfirmed };
    }
}

export const userRepository = new UserRepository();
