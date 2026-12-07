import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { wishlistService } from "./wishlist.service.js";

export const getWishlist = asyncHandler(async (req, res) => {
    const wishlist = await wishlistService.getWishlist(requireUser(req)._id);

    return res.status(200).json({ success: true, data: wishlist });
});

export const addToWishlist = asyncHandler(async (req, res) => {
    const wishlist = await wishlistService.addProduct({
        userId: requireUser(req)._id,
        productId: req.body.productId,
    });

    return res.status(201).json({ success: true, data: wishlist });
});

export const removeFromWishlist = asyncHandler(async (req, res) => {
    const wishlist = await wishlistService.removeProduct({
        userId: requireUser(req)._id,
        productId: req.params.productId,
    });

    return res.status(200).json({ success: true, data: wishlist });
});
