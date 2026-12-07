import voucherCodes from "voucher-code-generator";
import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { couponRedemptionRepository, couponRepository } from "./coupon.repository.js";
import type { CouponDocument, ICoupon } from "./coupon.model.js";

const CODE_LENGTH = 5;

const assertOwnership = (coupon: ICoupon, userId: ObjectIdLike): void => {
    if (coupon.createdBy.toString() !== userId.toString()) {
        throw AppError.forbidden("not authorized");
    }
};

export interface CreateCouponInput {
    discount: number;
    expiredAt: string | number | Date;
    userId: ObjectIdLike;
}

const createCoupon = async ({
    discount,
    expiredAt,
    userId,
}: CreateCouponInput): Promise<CouponDocument> => {
    const [code] = voucherCodes.generate({ length: CODE_LENGTH });

    return couponRepository.create({
        name: code,
        discount,
        expiredAt: new Date(expiredAt).getTime(),
        createdBy: userId,
    }) as Promise<CouponDocument>;
};

export interface UpdateCouponInput {
    code: string;
    discount?: number;
    expiredAt?: string | number | Date;
    userId: ObjectIdLike;
}

const updateCoupon = async ({
    code,
    discount,
    expiredAt,
    userId,
}: UpdateCouponInput): Promise<CouponDocument> => {
    const coupon = await couponRepository.findActiveByCode(code);
    if (!coupon) throw AppError.notFound("Coupon not found");

    assertOwnership(coupon, userId);

    if (discount !== undefined) coupon.discount = discount;
    if (expiredAt !== undefined) coupon.expiredAt = new Date(expiredAt).getTime();

    await coupon.save();
    return coupon;
};

const deleteCoupon = async ({
    code,
    userId,
}: {
    code: string;
    userId: ObjectIdLike;
}): Promise<boolean> => {
    const coupon = await couponRepository.findByCode(code);
    if (!coupon) throw AppError.notFound("Coupon not found");

    assertOwnership(coupon, userId);

    await couponRepository.deleteByCode(code);
    return true;
};

const listCoupons = () => couponRepository.findAll();

/** Used by the order module: resolves a code to a still valid coupon. */
/**
 * Validates a code for one customer.
 *
 * Caps were previously not checked at all: a coupon could be redeemed by the
 * same customer, and by everyone else, without limit until it expired.
 */
const getValidCoupon = async (code: string, userId?: ObjectIdLike): Promise<CouponDocument> => {
    const coupon = await couponRepository.findActiveByCode(code);
    if (!coupon) throw AppError.badRequest("invalid coupon");

    if (coupon.maxRedemptions > 0) {
        const used = await couponRedemptionRepository.countForCoupon(String(coupon._id));
        if (used >= coupon.maxRedemptions) {
            throw AppError.badRequest("this coupon has reached its limit");
        }
    }

    if (userId) {
        const mine = await couponRedemptionRepository.countForUser(
            String(coupon._id),
            String(userId)
        );
        if (mine >= coupon.maxPerUser) {
            throw AppError.badRequest("you have already used this coupon");
        }
    }

    return coupon;
};

/**
 * Records a redemption, atomically respecting the global cap.
 *
 * The conditional `$inc` is what makes the cap safe under concurrency: reading
 * the count and then incrementing is a race, while an update that only matches
 * while the counter is below the cap reports how many rows it changed.
 */
const recordRedemption = async (
    coupon: CouponDocument,
    userId: ObjectIdLike,
    orderId?: ObjectIdLike
): Promise<void> => {
    if (coupon.maxRedemptions > 0) {
        const claimed = await couponRepository.claimRedemptionSlot(String(coupon._id));
        if (!claimed) throw AppError.badRequest("this coupon has reached its limit");
    } else {
        await couponRepository.findByIdAndUpdate(coupon._id, { $inc: { redeemedCount: 1 } });
    }

    await couponRedemptionRepository.create({
        coupon: coupon._id,
        user: userId,
        order: orderId,
    } as never);
};

/** Gives a redemption back when the order that used it is cancelled or refunded. */
const releaseRedemption = async (orderId: ObjectIdLike, couponId?: ObjectIdLike): Promise<void> => {
    await couponRedemptionRepository.removeForOrder(String(orderId));

    if (couponId) {
        await couponRepository.findByIdAndUpdate(couponId, { $inc: { redeemedCount: -1 } });
    }
};

export const couponService = {
    createCoupon,
    updateCoupon,
    deleteCoupon,
    listCoupons,
    getValidCoupon,
    recordRedemption,
    releaseRedemption,
};
