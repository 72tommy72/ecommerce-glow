import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { productRepository } from "../product/product.repository.js";
import { cartRepository } from "./cart.repository.js";
import type { CartDocument, ICart, ICartItem } from "./cart.model.js";

/** An empty cart is a valid state, so a new user never gets a 404. */
export type CartView = CartDocument | Pick<ICart, "userId" | "products" | "subTotal">;

/** Recalculates the cart total from the current product prices. */
const calculateSubTotal = async (items: ICartItem[]): Promise<number> => {
    let subTotal = 0;

    // The cart is read on every page load, so it does not get to make one
    // query per line.
    const products = await productRepository.find({
        _id: { $in: items.map((item) => item.productId) },
    });
    const priceById = new Map(
        // `as const` keeps this a tuple; without it the Map's value type
        // widens to `string | number` and the arithmetic below stops compiling.
        products.map((product) => [String(product._id), product.finalPrice ?? 0] as const)
    );

    for (const item of items) {
        subTotal += (priceById.get(String(item.productId)) ?? 0) * item.quantity;
    }

    return Number(subTotal.toFixed(2));
};

export interface AddToCartInput {
    userId: ObjectIdLike;
    productId: ObjectIdLike;
    quantity: number;
}

const addToCart = async ({
    userId,
    productId,
    quantity,
}: AddToCartInput): Promise<CartDocument> => {
    const product = await productRepository.findOne({
        _id: productId,
        availableItems: { $gte: quantity },
    });

    if (!product) throw new AppError("please check the quantity ", 401);

    const cart = await cartRepository.findByUser(userId);

    if (!cart) {
        return cartRepository.create({
            userId,
            products: [{ productId, quantity }],
            subTotal: (product.finalPrice ?? 0) * quantity,
        }) as Promise<CartDocument>;
    }

    const existingItem = cart.products.find(
        (item) => item.productId.toString() === productId.toString()
    );

    if (existingItem) {
        existingItem.quantity = quantity;
    } else {
        cart.products.push({ productId, quantity } as ICartItem);
    }

    cart.subTotal = await calculateSubTotal(cart.products);
    await cart.save();

    return cart;
};

const removeFromCart = async ({
    userId,
    productId,
}: {
    userId: ObjectIdLike;
    productId: ObjectIdLike;
}): Promise<CartDocument> => {
    const product = await productRepository.findById(productId);
    if (!product) throw new AppError("invalid product id ", 401);

    const cart = await cartRepository.findOne({
        userId,
        "products.productId": productId,
    });

    if (!cart) throw new AppError("no product in cart  ", 401);

    cart.products = cart.products.filter(
        (item) => item.productId.toString() !== productId.toString()
    );
    cart.subTotal = await calculateSubTotal(cart.products);
    await cart.save();

    return cart;
};

const getCart = async (userId: ObjectIdLike): Promise<CartView> => {
    const cart = await cartRepository.findByUserPopulated(userId);
    if (!cart) return { userId: userId as never, products: [], subTotal: 0 };
    return cart;
};

const clearCart = (userId: ObjectIdLike) => cartRepository.clearUserCart(userId);

export const cartService = { addToCart, removeFromCart, getCart, clearCart };
