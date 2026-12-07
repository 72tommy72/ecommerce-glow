import { BaseRepository } from "../../shared/baseRepository.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { Wishlist, type IWishlist } from "./wishlist.model.js";

const PRODUCT_FIELDS =
    "name price discount defaultImage averageRating totalReviews availableItems createdAt";

class WishlistRepository extends BaseRepository<IWishlist> {
    constructor() {
        super(Wishlist);
    }

    findByUser(userId: ObjectIdLike) {
        return this.findOne({ userId });
    }

    findByUserPopulated(userId: ObjectIdLike) {
        return this.findOne({ userId }, { populate: { path: "products", select: PRODUCT_FIELDS } });
    }

    /** Adds the product only if it is not already there. */
    addProduct(userId: ObjectIdLike, productId: ObjectIdLike) {
        return this.findOneAndUpdate(
            { userId },
            { $addToSet: { products: productId } },
            { new: true, upsert: true }
        );
    }

    removeProduct(userId: ObjectIdLike, productId: ObjectIdLike) {
        return this.findOneAndUpdate({ userId }, { $pull: { products: productId } }, { new: true });
    }
}

export const wishlistRepository = new WishlistRepository();
