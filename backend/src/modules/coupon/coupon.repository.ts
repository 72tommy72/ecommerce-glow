import { BaseRepository } from "../../shared/baseRepository.js";
import { Coupon, CouponRedemption, type ICoupon, type ICouponRedemption } from "./coupon.model.js";

class CouponRepository extends BaseRepository<ICoupon> {
    constructor() {
        super(Coupon);
    }

    findByCode(code: string) {
        return this.findOne({ name: code });
    }

    /** Only returns the coupon when it has not expired yet. */
    findActiveByCode(code: string) {
        return this.findOne({ name: code, expiredAt: { $gt: Date.now() } });
    }

    deleteByCode(code: string) {
        return this.findOneAndDelete({ name: code });
    }

    findAll() {
        return this.find({}, { sort: { createdAt: -1 } });
    }

    /**
     * Increments the counter only while it is under the cap, and reports
     * whether it managed to. Atomic, so concurrent checkouts cannot both take
     * the last slot.
     */
    async claimRedemptionSlot(couponId: string): Promise<boolean> {
        const result = await this.model.updateOne(
            { _id: couponId, $expr: { $lt: ["$redeemedCount", "$maxRedemptions"] } } as never,
            { $inc: { redeemedCount: 1 } }
        );

        return result.modifiedCount === 1;
    }
}

export const couponRepository = new CouponRepository();

class CouponRedemptionRepository extends BaseRepository<ICouponRedemption> {
    constructor() {
        super(CouponRedemption);
    }

    countForUser(couponId: string, userId: string) {
        return this.countDocuments({ coupon: couponId, user: userId });
    }

    countForCoupon(couponId: string) {
        return this.countDocuments({ coupon: couponId });
    }

    removeForOrder(orderId: string) {
        return this.deleteMany({ order: orderId });
    }
}

export const couponRedemptionRepository = new CouponRedemptionRepository();
