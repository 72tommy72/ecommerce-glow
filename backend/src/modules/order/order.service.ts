import os from "os";
import path from "path";
import type { FilterQuery } from "mongoose";
import { AppError } from "../../shared/appError.js";
import { env } from "../../config/env.js";
import {
    ORDER_STATUS,
    PAYMENT_METHODS,
    type OrderStatus,
} from "../../shared/constants.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta, PaginationInput } from "../../shared/types.js";
import { buildFolder, uploadToFolder } from "../../shared/services/cloudStorage.service.js";
import { createInvoice, removeInvoiceFile } from "../../shared/services/invoice.service.js";
import { sendEmail } from "../../shared/services/email.service.js";
import { cartRepository } from "../cart/cart.repository.js";
import { cartService } from "../cart/cart.service.js";
import { couponService } from "../coupon/coupon.service.js";
import { productRepository } from "../product/product.repository.js";
import type { ICartItem } from "../cart/cart.model.js";
import type { UserDocument } from "../user/user.model.js";
import { orderRepository } from "./order.repository.js";
import { constructWebhookEvent, createCheckoutSession } from "./order.payment.service.js";
import type { IOrder, IOrderItem, OrderDocument } from "./order.model.js";
import { PERMISSIONS, roleHas } from "../../shared/permissions.js";
import { shippingService } from "../shipping/shipping.service.js";
import { taxService } from "../tax/tax.service.js";
import { stockReservationService } from "../product/stockReservation.service.js";
import { WebhookEvent } from "./webhookEvent.model.js";
import { logger } from "../../shared/logger.js";

/** A finished order can no longer change state. */
const FINAL_STATUSES: OrderStatus[] = [ORDER_STATUS.CANCELED, ORDER_STATUS.REFUNDED];

/**
 * A shipped order becomes a return, not a cancellation — and an order that is
 * already finished cannot be cancelled again.
 *
 * The terminal statuses were missing from this list, so cancelling an already
 * cancelled order passed the guard and restored its stock a second time. Ten
 * units, an order for three, two cancellations, thirteen units on the shelf.
 */
const NON_CANCELABLE_STATUSES: OrderStatus[] = [
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.DELIVERED,
    ...FINAL_STATUSES,
];
const DEFAULT_PAGE_SIZE = 20;

/** The temp folder also works on read-only filesystems (Vercel). */
const buildInvoicePath = (orderId: ObjectIdLike): string =>
    path.join(os.tmpdir(), "invoices", `${String(orderId)}.pdf`);

/** Turns cart lines into order lines while validating availability. */
const buildOrderProducts = async (
    cartProducts: ICartItem[]
): Promise<{ orderProducts: IOrderItem[]; orderPrice: number }> => {
    const orderProducts: IOrderItem[] = [];
    let orderPrice = 0;

    // One query for the whole cart instead of one per line. A ten-item cart was
    // ten sequential round trips on the hottest path in the application.
    const products = await productRepository.find({
        _id: { $in: cartProducts.map((item) => item.productId) },
    });
    const byId = new Map(products.map((product) => [String(product._id), product] as const));

    for (const item of cartProducts) {
        const product = byId.get(String(item.productId));
        if (!product) {
            throw AppError.notFound(`product ${String(item.productId)} not found!`);
        }
        if (!product.inStock(item.quantity)) {
            throw AppError.badRequest(`${product.name} is out of stock`);
        }

        const totalPrice = item.quantity * product.finalPrice;

        orderProducts.push({
            productId: product._id,
            quantity: item.quantity,
            name: product.name,
            itemPrice: product.finalPrice,
            totalPrice,
        });

        orderPrice += totalPrice;
    }

    return { orderProducts, orderPrice };
};

const attachInvoice = async (order: OrderDocument, user: UserDocument) => {
    const invoicePath = buildInvoicePath(order._id);

    await createInvoice(
        {
            shipping: { name: user.userName, address: order.address, country: "EG" },
            items: order.products,
            subTotal: order.price,
            paid: order.finalPrice,
            invoiceNumber: order._id.toString(),
        },
        invoicePath
    );

    const invoice = await uploadToFolder(
        invoicePath,
        buildFolder("order", "invoice", user._id.toString())
    );

    removeInvoiceFile(invoicePath);

    order.invoice = invoice;
    await order.save();

    return invoice;
};

const restoreStock = async (products: IOrderItem[]): Promise<void> => {
    for (const product of products) {
        await productRepository.increaseStock(product.productId, product.quantity);
    }
};

/**
 * Takes stock for an order, recorded as reservations so an unpaid order can be
 * swept without guessing what it was holding.
 */
const reserveStock = (orderId: ObjectIdLike, products: IOrderItem[]): Promise<unknown> =>
    stockReservationService.reserve(
        orderId,
        products.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            name: line.name,
        }))
    );

export interface CreateOrderInput {
    user: UserDocument;
    address: string;
    phone: string;
    payment: string;
    coupon?: string;
    /** ISO-3166 alpha-2. Drives both the shipping zone and the tax rate. */
    country?: string;
    shippingMethodId?: string;
}

/**
 * Computes what the customer will actually be charged.
 *
 * Everything is recalculated server-side even though the client already showed
 * a total: the figures that arrive with a request are display state, not input.
 */
const priceOrder = async ({
    subtotal,
    discountPercent,
    country,
    shippingMethodId,
}: {
    subtotal: number;
    discountPercent: number;
    country?: string;
    shippingMethodId?: string;
}) => {
    const discount = discountPercent
        ? Math.round(((subtotal * discountPercent) / 100) * 100) / 100
        : 0;
    const discounted = subtotal - discount;

    let shippingCents = 0;
    let shippingMethod: { id?: string; name?: string } | undefined;

    if (country && shippingMethodId) {
        const option = await shippingService.priceMethod({
            methodId: shippingMethodId,
            country,
            subtotalCents: discounted,
        });
        shippingCents = option.priceCents;
        shippingMethod = { id: option.methodId, name: option.name };
    }

    // Tax applies to goods, not to delivery, unless a jurisdiction says
    // otherwise — and none of the ones configured here do.
    const tax = country
        ? await taxService.resolveForLine({ country, amount: discounted })
        : { rate: 0, amount: 0, name: "No tax" };

    return {
        discount,
        shippingCents,
        shippingMethod,
        taxCents: tax.amount,
        taxRate: tax.rate,
        totalCents: Math.round(discounted + shippingCents + tax.amount),
    };
};

const createOrder = async ({
    user,
    address,
    phone,
    payment,
    coupon: couponCode,
    country,
    shippingMethodId,
}: CreateOrderInput): Promise<{ order: OrderDocument; checkoutUrl: string | null }> => {
    const coupon = couponCode ? await couponService.getValidCoupon(couponCode, user._id) : undefined;

    const cart = await cartRepository.findByUser(user._id);
    if (!cart || cart.products.length < 1) {
        throw AppError.badRequest("Empty cart");
    }

    const { orderProducts, orderPrice } = await buildOrderProducts(cart.products);

    const totals = await priceOrder({
        subtotal: orderPrice,
        discountPercent: coupon?.discount ?? 0,
        country,
        shippingMethodId,
    });

    const order = (await orderRepository.create({
        user: user._id,
        products: orderProducts,
        address,
        phone,
        coupon: { id: coupon?._id, name: coupon?.name, discount: coupon?.discount },
        payment,
        price: orderPrice,
        discountCents: totals.discount,
        shippingCents: totals.shippingCents,
        shippingMethod: totals.shippingMethod,
        taxCents: totals.taxCents,
        taxRate: totals.taxRate,
        totalCents: totals.totalCents,
    })) as OrderDocument;

    // Stock first: it is the operation that can fail for a legitimate reason,
    // and failing before an invoice exists is cheaper than failing after.
    try {
        await reserveStock(order._id, order.products);
    } catch (error) {
        await orderRepository.findByIdAndDelete(order._id);
        throw error;
    }

    // Cash orders are committed immediately: there is no payment window to
    // protect against, and leaving the reservation active would let the sweeper
    // hand the stock back under a live order.
    if (payment !== PAYMENT_METHODS.VISA) {
        await stockReservationService.commit(order._id);
    }

    if (coupon) await couponService.recordRedemption(coupon, user._id);

    await cartService.clearCart(user._id);

    // The invoice and its email are best-effort. Previously stock and the cart
    // were only touched when the email succeeded, so an unreachable mailbox
    // produced paid orders that never decremented stock and never emptied the
    // cart — the exact failure a shop without SMTP configured would hit on
    // every single order.
    try {
        const invoice = await attachInvoice(order, user);

        await sendEmail({
            to: user.email,
            subject: "order invoice",
            attachments: [{ path: invoice.url, contentType: "application/pdf" }],
        });
    } catch (error) {
        logger.error("invoice generation failed", { orderId: String(order._id), reason: (error as Error).message });
    }

    if (payment === PAYMENT_METHODS.VISA) {
        const session = await createCheckoutSession(order);
        order.paymentSessionId = session.id;
        await order.save();
        return { order, checkoutUrl: session.url };
    }

    return { order, checkoutUrl: null };
};

/** Orders of the signed-in user, newest first. */
const listUserOrders = (userId: ObjectIdLike) => orderRepository.findByUser(userId);

const getUserOrder = async ({
    orderId,
    user,
}: {
    orderId: ObjectIdLike;
    user: UserDocument;
}): Promise<OrderDocument> => {
    const order = await orderRepository.findById(orderId);
    if (!order) throw AppError.notFound("order not found");

    const isOwner = order.user?.toString() === user._id.toString();
    if (!isOwner && !roleHas(user.role, PERMISSIONS.ORDER_READ_ANY)) {
        throw AppError.forbidden("not authorized");
    }

    return order as OrderDocument;
};

const cancelOrder = async ({
    orderId,
    user,
}: {
    orderId: ObjectIdLike;
    user: UserDocument;
}): Promise<OrderDocument> => {
    const order = await getUserOrder({ orderId, user });

    if (NON_CANCELABLE_STATUSES.includes(order.status)) {
        throw AppError.badRequest(
            FINAL_STATUSES.includes(order.status)
                ? `this order is already ${order.status}`
                : "a shipped order cannot be cancelled — open a return instead"
        );
    }

    order.status = ORDER_STATUS.CANCELED;
    await order.save();

    // Release the reservation if it is still open; a committed order needs its
    // stock put back directly, which restoreStock does.
    const stillHeld = await stockReservationService.activeForOrder(order._id);
    if (stillHeld > 0) await stockReservationService.release(order._id);
    else await restoreStock(order.products);

    // A cancelled order must not consume a redemption the customer never got
    // the benefit of.
    await couponService.releaseRedemption(order._id, order.coupon?.id);

    return order;
};

/* --------------------------------- admin --------------------------------- */

export interface AdminOrderQuery extends PaginationInput {
    status?: string;
    isPaid?: string | boolean;
}

const listAllOrders = async ({
    page,
    limit,
    status,
    isPaid,
}: AdminOrderQuery): Promise<{ orders: OrderDocument[]; meta: PageMeta }> => {
    const pageSize = resolvePageSize(limit, DEFAULT_PAGE_SIZE);
    const currentPage = resolvePage(page);

    const filter: FilterQuery<IOrder> = {};
    if (status) filter.status = status as OrderStatus;
    if (isPaid !== undefined) filter.isPaid = isPaid === "true" || isPaid === true;

    const [orders, total] = await Promise.all([
        orderRepository.findAllDetailed({
            filter,
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }),
        orderRepository.countDocuments(filter),
    ]);

    return { orders: orders as OrderDocument[], meta: buildPageMeta(currentPage, pageSize, total) };
};

const updateOrderStatus = async ({
    orderId,
    status,
}: {
    orderId: ObjectIdLike;
    status: OrderStatus;
}): Promise<{ order: OrderDocument; previousStatus: OrderStatus }> => {
    const order = await orderRepository.findById(orderId);
    if (!order) throw AppError.notFound("order not found");

    const previousStatus = order.status;

    if (order.status === status) {
        throw AppError.badRequest(`order is already ${status}`);
    }

    if (FINAL_STATUSES.includes(order.status)) {
        throw AppError.badRequest(`a ${order.status} order can no longer change status`);
    }

    order.status = status;
    await order.save();

    // going to canceled / refunded puts the items back on the shelf
    if (FINAL_STATUSES.includes(status)) {
        await restoreStock(order.products);
    }

    return { order: order as OrderDocument, previousStatus };
};

/**
 * Entry point of POST /order/webhook.
 * Stripe is the only source of truth for "the money actually arrived".
 */
const handlePaymentWebhook = async ({
    rawBody,
    signature,
}: {
    rawBody: Buffer;
    signature?: string;
}): Promise<{ handled: boolean; type: string; duplicate?: boolean }> => {
    if (!env.stripe.webhookSecret) {
        throw AppError.internal("stripe webhook secret is not configured");
    }
    if (!signature) throw AppError.badRequest("missing stripe signature");

    let event;
    try {
        event = constructWebhookEvent(rawBody, signature);
    } catch (error) {
        throw AppError.badRequest(`invalid stripe signature: ${(error as Error).message}`);
    }

    // Record the event before acting on it. A duplicate insert means this
    // delivery has already been handled, so it is acknowledged and dropped —
    // returning an error would make Stripe retry a message that succeeded.
    try {
        await WebhookEvent.create({
            provider: "stripe",
            providerEventId: event.id,
            type: event.type,
        });
    } catch (error) {
        if ((error as { code?: number }).code === 11000) {
            return { handled: true, type: event.type, duplicate: true };
        }
        throw error;
    }

    const session = event.data?.object as { metadata?: { order_id?: string } };
    const orderId = session?.metadata?.order_id;
    if (!orderId) return { handled: false, type: event.type };

    if (event.type === "checkout.session.completed") {
        await orderRepository.findByIdAndUpdate(orderId, { isPaid: true, paidAt: new Date() });
        // Payment landed, so the held stock is gone for good and the sweeper
        // must stop considering it releasable.
        await stockReservationService.commit(orderId);
        await WebhookEvent.updateOne({ providerEventId: event.id }, { processedAt: new Date() });
        return { handled: true, type: event.type };
    }

    if (event.type === "checkout.session.expired") {
        const order = await orderRepository.findById(orderId);
        if (order && !order.isPaid && order.status === ORDER_STATUS.PLACED) {
            order.status = ORDER_STATUS.CANCELED;
            await order.save();
            await stockReservationService.release(orderId);
            await couponService.releaseRedemption(orderId, order.coupon?.id);
        }
        await WebhookEvent.updateOne({ providerEventId: event.id }, { processedAt: new Date() });
        return { handled: true, type: event.type };
    }

    return { handled: false, type: event.type };
};

export const orderService = {
    createOrder,
    cancelOrder,
    listUserOrders,
    getUserOrder,
    listAllOrders,
    updateOrderStatus,
    handlePaymentWebhook,
};
