import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { cartService } from "./cart.service.js";

export const addToCart = asyncHandler(async (req, res) => {
    const cart = await cartService.addToCart({
        userId: requireUser(req)._id,
        productId: req.body.productId,
        quantity: req.body.quantity,
    });

    return res.status(201).json({ success: true, message: cart });
});

export const deleteFromCart = asyncHandler(async (req, res) => {
    const cart = await cartService.removeFromCart({
        userId: requireUser(req)._id,
        productId: req.body.productId,
    });

    return res.status(201).json({ success: true, message: cart });
});

export const getCart = asyncHandler(async (req, res) => {
    const cart = await cartService.getCart(requireUser(req)._id);

    return res.status(200).json({ success: true, data: cart });
});
