import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { couponService } from "./coupon.service.js";

export const createCoupon = asyncHandler(async (req, res) => {
    const coupon = await couponService.createCoupon({
        discount: req.body.discount,
        expiredAt: req.body.expiredAt,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({ success: true, message: coupon });
});

export const updateCoupon = asyncHandler(async (req, res) => {
    const coupon = await couponService.updateCoupon({
        code: req.params.code,
        discount: req.body.discount,
        expiredAt: req.body.expiredAt,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({
        success: true,
        message: "Coupon updated successfully",
        data: coupon,
    });
});

export const deleteCoupon = asyncHandler(async (req, res) => {
    await couponService.deleteCoupon({
        code: req.params.code,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({
        success: true,
        message: "Coupon deleted successfully",
    });
});

export const allCoupons = asyncHandler(async (req, res) => {
    const coupons = await couponService.listCoupons();

    return res.status(200).json({
        success: true,
        message: "Coupons",
        data: coupons,
    });
});
