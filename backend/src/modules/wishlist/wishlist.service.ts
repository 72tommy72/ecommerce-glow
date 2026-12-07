import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { productRepository } from "../product/product.repository.js";
import { wishlistRepository } from "./wishlist.repository.js";
import type { IWishlist, WishlistDocument } from "./wishlist.model.js";

export type WishlistView = WishlistDocument | Pick<IWishlist, "userId" | "products">;

const getWishlist = async (userId: ObjectIdLike): Promise<WishlistView> => {
    const wishlist = await wishlistRepository.findByUserPopulated(userId);
    // an empty wishlist is a valid state, never a 404
    if (!wishlist) return { userId: userId as never, products: [] };
    return wishlist;
};

const addProduct = async ({
    userId,
    productId,
}: {
    userId: ObjectIdLike;
    productId: ObjectIdLike;
}): Promise<WishlistView> => {
    const product = await productRepository.findById(productId);
    if (!product) throw AppError.notFound("Product not found");

    await wishlistRepository.addProduct(userId, productId);

    return getWishlist(userId);
};

const removeProduct = async ({
    userId,
    productId,
}: {
    userId: ObjectIdLike;
    productId: ObjectIdLike;
}): Promise<WishlistView> => {
    const wishlist = await wishlistRepository.findByUser(userId);
    if (!wishlist) throw AppError.notFound("wishlist not found");

    await wishlistRepository.removeProduct(userId, productId);

    return getWishlist(userId);
};

export const wishlistService = { getWishlist, addProduct, removeProduct };
