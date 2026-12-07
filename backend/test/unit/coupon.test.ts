import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { Coupon, CouponRedemption } from "../../src/modules/coupon/coupon.model.js";
import { couponService } from "../../src/modules/coupon/coupon.service.js";

const makeCoupon = (overrides: Record<string, unknown> = {}) =>
    Coupon.create({
        name: "SAVE1",
        discount: 10,
        expiredAt: Date.now() + 86_400_000,
        createdBy: new mongoose.Types.ObjectId(),
        ...overrides,
    });

describe("coupon validation", () => {
    it("accepts a live coupon", async () => {
        await makeCoupon();
        const coupon = await couponService.getValidCoupon("SAVE1");
        expect(coupon.discount).toBe(10);
    });

    it("rejects an unknown code", async () => {
        await expect(couponService.getValidCoupon("NOPE1")).rejects.toThrow(/invalid coupon/i);
    });

    it("rejects an expired coupon", async () => {
        await makeCoupon({ name: "OLD01", expiredAt: Date.now() - 1000 });
        await expect(couponService.getValidCoupon("OLD01")).rejects.toThrow();
    });

    it("stops a customer reusing a single-use coupon", async () => {
        const coupon = await makeCoupon({ maxPerUser: 1 });
        const user = new mongoose.Types.ObjectId();

        await couponService.recordRedemption(coupon, user);

        await expect(couponService.getValidCoupon("SAVE1", user)).rejects.toThrow(/already used/i);
    });

    it("still allows a different customer", async () => {
        const coupon = await makeCoupon({ maxPerUser: 1 });
        await couponService.recordRedemption(coupon, new mongoose.Types.ObjectId());

        const stillValid = await couponService.getValidCoupon("SAVE1", new mongoose.Types.ObjectId());
        expect(stillValid.name).toBe("SAVE1");
    });

    it("refuses once the global cap is reached", async () => {
        const coupon = await makeCoupon({ maxRedemptions: 2 });

        await couponService.recordRedemption(coupon, new mongoose.Types.ObjectId());
        await couponService.recordRedemption(coupon, new mongoose.Types.ObjectId());

        await expect(
            couponService.getValidCoupon("SAVE1", new mongoose.Types.ObjectId())
        ).rejects.toThrow(/limit/i);
    });

    /**
     * Reading the counter and then incrementing is a race; the conditional
     * update is what makes the cap hold when everyone arrives at once.
     */
    it("never exceeds the global cap under concurrency", async () => {
        const coupon = await makeCoupon({ maxRedemptions: 3 });

        const attempts = await Promise.allSettled(
            Array.from({ length: 20 }, () =>
                couponService.recordRedemption(coupon, new mongoose.Types.ObjectId())
            )
        );

        const succeeded = attempts.filter((attempt) => attempt.status === "fulfilled");
        expect(succeeded).toHaveLength(3);

        expect(await CouponRedemption.countDocuments({ coupon: coupon._id })).toBe(3);
        expect((await Coupon.findById(coupon._id))!.redeemedCount).toBe(3);
    });

    it("gives the redemption back when the order is cancelled", async () => {
        const coupon = await makeCoupon({ maxRedemptions: 1 });
        const user = new mongoose.Types.ObjectId();
        const order = new mongoose.Types.ObjectId();

        await couponService.recordRedemption(coupon, user, order);
        await couponService.releaseRedemption(order, coupon._id);

        expect(await CouponRedemption.countDocuments({ coupon: coupon._id })).toBe(0);
        const validAgain = await couponService.getValidCoupon("SAVE1", user);
        expect(validAgain.name).toBe("SAVE1");
    });
});
