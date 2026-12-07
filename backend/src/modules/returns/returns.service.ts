import { AppError } from "../../shared/appError.js";
import { ORDER_STATUS } from "../../shared/constants.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta } from "../../shared/types.js";
import { orderRepository } from "../order/order.repository.js";
import { productRepository } from "../product/product.repository.js";
import { settingsService } from "../settings/settings.service.js";
import { notificationService } from "../notification/notification.service.js";
import { returnsRepository } from "./returns.repository.js";
import {
    RETURN_STATUS,
    type ReturnReason,
    type ReturnRequestDocument,
    type ReturnStatus,
} from "./returns.model.js";

/**
 * The lifecycle, declared once.
 *
 * Every transition goes through `assertTransition`, so a new caller cannot
 * invent a path — which is how a return ends up refunded without anyone having
 * looked at the goods.
 */
const TRANSITIONS: Record<ReturnStatus, ReturnStatus[]> = {
    [RETURN_STATUS.REQUESTED]: [RETURN_STATUS.APPROVED, RETURN_STATUS.REJECTED],
    [RETURN_STATUS.APPROVED]: [RETURN_STATUS.RECEIVED, RETURN_STATUS.REJECTED],
    [RETURN_STATUS.RECEIVED]: [RETURN_STATUS.INSPECTED],
    [RETURN_STATUS.INSPECTED]: [RETURN_STATUS.REFUNDED, RETURN_STATUS.REJECTED],
    [RETURN_STATUS.REFUNDED]: [],
    [RETURN_STATUS.REJECTED]: [],
};

const assertTransition = (from: ReturnStatus, to: ReturnStatus): void => {
    if (!TRANSITIONS[from].includes(to)) {
        throw AppError.badRequest(`a ${from} return cannot become ${to}`);
    }
};

export interface RequestedItem {
    productId: string;
    quantity: number;
    reason: ReturnReason;
}

/**
 * Opens a return against specific order lines.
 *
 * Three things are checked and each of them has bitten a real shop: the order
 * was actually delivered, the window has not closed, and the customer is not
 * claiming more units than they bought once earlier requests are counted.
 */
const requestReturn = async ({
    orderId,
    userId,
    items,
    comment,
}: {
    orderId: ObjectIdLike;
    userId: ObjectIdLike;
    items: RequestedItem[];
    comment?: string;
}): Promise<ReturnRequestDocument> => {
    const order = await orderRepository.findById(orderId);
    if (!order) throw AppError.notFound("order not found");

    if (String(order.user) !== String(userId)) {
        throw AppError.forbidden("not authorized");
    }

    if (order.status !== ORDER_STATUS.DELIVERED) {
        throw AppError.badRequest("only delivered orders can be returned");
    }

    const windowDays = await settingsService.get<number>("orders.returnWindowDays");
    const deliveredAt = order.updatedAt ?? order.createdAt;
    const deadline = new Date(deliveredAt).getTime() + windowDays * 24 * 60 * 60 * 1000;

    if (Date.now() > deadline) {
        throw AppError.badRequest(`returns close ${windowDays} days after delivery`);
    }

    // Anything already claimed counts against the remaining quantity, so a
    // customer cannot open three requests for the same single item.
    const existing = await returnsRepository.findOpenForOrder(String(orderId));
    const alreadyClaimed = new Map<string, number>();
    existing.forEach((request) => {
        request.items.forEach((item) => {
            const key = String(item.productId);
            alreadyClaimed.set(key, (alreadyClaimed.get(key) ?? 0) + item.quantity);
        });
    });

    const returnItems = items.map((requested) => {
        const line = order.products.find(
            (product) => String(product.productId) === String(requested.productId)
        );

        if (!line) throw AppError.badRequest("that item is not on this order");

        const remaining = line.quantity - (alreadyClaimed.get(String(requested.productId)) ?? 0);
        if (requested.quantity > remaining) {
            throw AppError.badRequest(
                `only ${remaining} of "${line.name}" can still be returned`
            );
        }

        return {
            productId: line.productId,
            name: line.name,
            quantity: requested.quantity,
            itemPrice: line.itemPrice,
            reason: requested.reason,
        };
    });

    const request = await returnsRepository.create({
        order: orderId,
        user: userId,
        items: returnItems,
        comment,
        status: RETURN_STATUS.REQUESTED,
    } as never);

    await notificationService.dispatch({
        template: "return.requested",
        userId,
        email: (order as unknown as { email?: string }).email,
        data: { orderNumber: String(order._id).slice(-8).toUpperCase() },
    });

    return request as ReturnRequestDocument;
};

const decide = async ({
    returnId,
    approved,
    note,
    staffId,
}: {
    returnId: ObjectIdLike;
    approved: boolean;
    note?: string;
    staffId: ObjectIdLike;
}): Promise<ReturnRequestDocument> => {
    const request = await returnsRepository.findDetailed(String(returnId));
    if (!request) throw AppError.notFound("return request not found");

    const target = approved ? RETURN_STATUS.APPROVED : RETURN_STATUS.REJECTED;
    assertTransition(request.status, target);

    request.status = target;
    request.decidedBy = staffId as never;
    request.decisionNote = note;
    request.decidedAt = new Date();
    await request.save();

    await notificationService.dispatch({
        template: approved ? "return.approved" : "return.rejected",
        userId: request.user,
        data: { note },
    });

    return request as ReturnRequestDocument;
};

/** The goods arrived. Nothing is refunded and nothing is restocked yet. */
const markReceived = async (returnId: ObjectIdLike): Promise<ReturnRequestDocument> => {
    const request = await returnsRepository.findById(returnId);
    if (!request) throw AppError.notFound("return request not found");

    assertTransition(request.status, RETURN_STATUS.RECEIVED);

    request.status = RETURN_STATUS.RECEIVED;
    request.receivedAt = new Date();
    await request.save();

    return request as ReturnRequestDocument;
};

export interface InspectionDecision {
    productId: string;
    disposition: "restock" | "damaged";
}

/**
 * Inspection decides per item whether it goes back on the shelf or is written
 * off, and computes what will be refunded. Restocking blindly is how damaged
 * goods get resold.
 */
const inspect = async ({
    returnId,
    decisions,
}: {
    returnId: ObjectIdLike;
    decisions: InspectionDecision[];
}): Promise<ReturnRequestDocument> => {
    const request = await returnsRepository.findById(returnId);
    if (!request) throw AppError.notFound("return request not found");

    assertTransition(request.status, RETURN_STATUS.INSPECTED);

    const byProduct = new Map(decisions.map((decision) => [decision.productId, decision.disposition]));

    let refundAmount = 0;

    for (const item of request.items) {
        const disposition = byProduct.get(String(item.productId));
        if (!disposition) {
            throw AppError.badRequest(`no inspection decision for "${item.name}"`);
        }

        item.disposition = disposition;
        // Damaged goods are still refunded — the customer returned what they
        // were sent. The disposition governs stock, not the money.
        item.refundedAmount = item.itemPrice * item.quantity;
        refundAmount += item.refundedAmount;

        if (disposition === "restock") {
            await productRepository.increaseStock(item.productId, item.quantity);
        }
    }

    request.status = RETURN_STATUS.INSPECTED;
    request.inspectedAt = new Date();
    request.refundAmount = refundAmount;
    await request.save();

    return request as ReturnRequestDocument;
};

/**
 * Records the refund.
 *
 * Deliberately does not call Stripe: the refund is issued through the payment
 * provider by finance, and this records the reference. Firing a provider refund
 * from here would mean two systems both believing they own the money movement.
 */
const refund = async ({
    returnId,
    reference,
    amount,
}: {
    returnId: ObjectIdLike;
    reference?: string;
    amount?: number;
}): Promise<ReturnRequestDocument> => {
    const request = await returnsRepository.findDetailed(String(returnId));
    if (!request) throw AppError.notFound("return request not found");

    assertTransition(request.status, RETURN_STATUS.REFUNDED);

    const computed = request.refundAmount ?? 0;
    const finalAmount = amount ?? computed;

    if (finalAmount > computed) {
        throw AppError.badRequest("a refund cannot exceed what was paid for these items");
    }

    request.status = RETURN_STATUS.REFUNDED;
    request.refundAmount = finalAmount;
    request.refundedAt = new Date();
    request.refundReference = reference;
    await request.save();

    // A fully returned order becomes refunded; a partial one stays delivered.
    const order = await orderRepository.findById(request.order);
    if (order) {
        const orderedUnits = order.products.reduce((total, line) => total + line.quantity, 0);
        const returnedUnits = request.items.reduce((total, item) => total + item.quantity, 0);

        if (returnedUnits >= orderedUnits) {
            order.status = ORDER_STATUS.REFUNDED;
            await order.save();
        }
    }

    await notificationService.dispatch({
        template: "return.refunded",
        userId: request.user,
        data: {
            amount: finalAmount,
            orderNumber: String(request.order).slice(-8).toUpperCase(),
        },
    });

    return request as ReturnRequestDocument;
};

export interface ListReturnsResult {
    returns: ReturnRequestDocument[];
    meta: PageMeta;
}

const list = async ({
    page,
    limit,
    status,
    userId,
}: {
    page?: unknown;
    limit?: unknown;
    status?: string;
    /** Set for a customer; omitted for staff, who see everything. */
    userId?: ObjectIdLike;
} = {}): Promise<ListReturnsResult> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 20);

    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (userId) filter.user = userId;

    const [returns, total] = await Promise.all([
        returnsRepository.findPage({
            filter,
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }),
        returnsRepository.countDocuments(filter),
    ]);

    return {
        returns: returns as ReturnRequestDocument[],
        meta: buildPageMeta(currentPage, pageSize, total),
    };
};

const getOne = async (
    returnId: ObjectIdLike,
    { userId, canReadAny }: { userId: ObjectIdLike; canReadAny: boolean }
): Promise<ReturnRequestDocument> => {
    const request = await returnsRepository.findDetailed(String(returnId));
    if (!request) throw AppError.notFound("return request not found");

    const owner = request.user as unknown as { _id?: ObjectIdLike };
    const ownerId = owner?._id ?? request.user;

    if (!canReadAny && String(ownerId) !== String(userId)) {
        throw AppError.forbidden("not authorized");
    }

    return request as ReturnRequestDocument;
};

export const returnsService = {
    requestReturn,
    decide,
    markReceived,
    inspect,
    refund,
    list,
    getOne,
};
