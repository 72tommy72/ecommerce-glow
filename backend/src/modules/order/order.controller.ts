import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { orderService } from "./order.service.js";
import { auditService } from "../audit/audit.service.js";
import { notificationService } from "../notification/notification.service.js";
import { loyaltyService } from "../loyalty/loyalty.service.js";
import { ORDER_STATUS } from "../../shared/constants.js";

export const createOrder = asyncHandler(async (req, res) => {
    const { payment, phone, address, coupon, country, shippingMethodId } = req.body;

    const { order, checkoutUrl } = await orderService.createOrder({
        user: requireUser(req),
        payment,
        phone,
        address,
        coupon,
        country,
        shippingMethodId,
    });

    // The envelope carries `data` everywhere else; `results` was a one-off.
    if (checkoutUrl) {
        return res.status(201).json({ success: true, data: { checkoutUrl }, results: checkoutUrl });
    }

    return res.status(201).json({
        success: true,
        data: {
            orderId: order._id,
            total: order.totalCents,
            shipping: order.shippingCents,
            tax: order.taxCents,
        },
        message: "order placed successfully",
    });
});

export const cancelOrder = asyncHandler(async (req, res) => {
    await orderService.cancelOrder({
        orderId: req.params.orderId,
        user: requireUser(req),
    });

    return res.json({
        success: true,
        message: "order canceled successfully ",
    });
});

export const myOrders = asyncHandler(async (req, res) => {
    const orders = await orderService.listUserOrders(requireUser(req)._id);

    return res.status(200).json({ success: true, data: orders });
});

export const singleOrder = asyncHandler(async (req, res) => {
    const order = await orderService.getUserOrder({
        orderId: req.params.orderId,
        user: requireUser(req),
    });

    return res.status(200).json({ success: true, data: order });
});

export const allOrders = asyncHandler(async (req, res) => {
    const { orders, meta } = await orderService.listAllOrders({
        page: req.query.page,
        limit: req.query.limit,
        status: req.query.status as string | undefined,
        isPaid: req.query.isPaid as string | undefined,
    });

    return res.status(200).json({ success: true, data: orders, meta });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
    const { order, previousStatus } = await orderService.updateOrderStatus({
        orderId: req.params.orderId,
        status: req.body.status,
    });

    // `order.user` is optional on the schema — an order without one cannot be
    // notified or credited, and that is a data problem rather than a crash.
    const orderUserId = order.user;

    // One place decides who to tell and how; the order module only reports
    // that the status moved.
    await notificationService.dispatch({
        template: `order.${req.body.status}`,
        userId: orderUserId,
        email: (order as unknown as { email?: string }).email,
        data: {
            orderNumber: String(order._id).slice(-8).toUpperCase(),
            reason: req.body.reason,
        },
    });

    // Points land on delivery, not on payment: awarding earlier lets a customer
    // earn, spend, then return the order.
    if (orderUserId && req.body.status === ORDER_STATUS.DELIVERED) {
        await loyaltyService.accrueForOrder({
            userId: orderUserId,
            orderId: order._id,
            orderTotal: order.price,
        });
    }

    if (orderUserId && req.body.status === ORDER_STATUS.REFUNDED) {
        await loyaltyService.reverseForOrder({ userId: orderUserId, orderId: order._id });
    }

    // "It says shipped and nobody knows who did that" is not an acceptable answer.
    await auditService.record({
        action: "order.status.changed",
        resourceType: "order",
        resourceId: req.params.orderId,
        before: { status: previousStatus },
        after: { status: req.body.status },
        reason: req.body.reason,
        req,
    });

    return res.status(200).json({ success: true, data: order });
});

/** Stripe calls this directly — no auth header, the signature is the proof. */
export const paymentWebhook = asyncHandler(async (req, res) => {
    const result = await orderService.handlePaymentWebhook({
        rawBody: req.body,
        // Express types a header as string | string[]; Stripe sends one.
        signature: Array.isArray(req.headers["stripe-signature"])
            ? req.headers["stripe-signature"][0]
            : req.headers["stripe-signature"],
    });

    return res.status(200).json({ received: true, ...result });
});
