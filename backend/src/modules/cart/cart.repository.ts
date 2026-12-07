import { BaseRepository } from "../../shared/baseRepository.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { Cart, type ICart } from "./cart.model.js";

class CartRepository extends BaseRepository<ICart> {
    constructor() {
        super(Cart);
    }

    findByUser(userId: ObjectIdLike) {
        return this.findOne({ userId });
    }

    findByUserPopulated(userId: ObjectIdLike) {
        return this.findOne({ userId }, { populate: "products.productId" });
    }

    clearUserCart(userId: ObjectIdLike) {
        return this.findOneAndUpdate({ userId }, { products: [], subTotal: 0 });
    }
}

export const cartRepository = new CartRepository();
