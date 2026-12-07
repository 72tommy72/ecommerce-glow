import { describe, expect, it, beforeEach } from "vitest";
import mongoose from "mongoose";
import { OrderModel } from "../../src/modules/order/order.model.js";
import { Product } from "../../src/modules/product/product.model.js";
import { returnsService } from "../../src/modules/returns/returns.service.js";
import { RETURN_STATUS } from "../../src/modules/returns/returns.model.js";
import { settingsService } from "../../src/modules/settings/settings.service.js";
import { Setting } from "../../src/modules/settings/settings.model.js";
import { ORDER_STATUS } from "../../src/shared/constants.js";

const userId = new mongoose.Types.ObjectId();

const makeDeliveredOrder = async (quantity = 2) => {
    const product = await Product.create({
        name: "Returned Object",
        description: "a thing",
        price: 100,
        availableItems: 5,
        cloudFolder: "test",
        defaultImage: { url: "http://x/y.png", id: "y" },
        createdBy: userId,
        category: new mongoose.Types.ObjectId(),
        subCategory: new mongoose.Types.ObjectId(),
        brand: new mongoose.Types.ObjectId(),
    });

    const order = await OrderModel.create({
        user: userId,
        products: [
            {
                productId: product._id,
                quantity,
                name: product.name,
                itemPrice: 100,
                totalPrice: 100 * quantity,
            },
        ],
        address: "10 Somewhere Street, Cairo",
        phone: "01012345678",
        payment: "cash",
        price: 100 * quantity,
        status: ORDER_STATUS.DELIVERED,
    });

    return { order, product };
};

describe("returns", () => {
    beforeEach(async () => {
        await Setting.deleteMany({});
        settingsService.invalidate();
    });

    it("opens a request against a delivered order", async () => {
        const { order, product } = await makeDeliveredOrder();

        const request = await returnsService.requestReturn({
            orderId: order._id,
            userId,
            items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
        });

        expect(request.status).toBe(RETURN_STATUS.REQUESTED);
        expect(request.items[0]!.itemPrice).toBe(100);
    });

    it("refuses an order that was never delivered", async () => {
        const { order, product } = await makeDeliveredOrder();
        order.status = ORDER_STATUS.SHIPPED;
        await order.save();

        await expect(
            returnsService.requestReturn({
                orderId: order._id,
                userId,
                items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
            })
        ).rejects.toThrow(/delivered/i);
    });

    it("refuses someone else's order", async () => {
        const { order, product } = await makeDeliveredOrder();

        await expect(
            returnsService.requestReturn({
                orderId: order._id,
                userId: new mongoose.Types.ObjectId(),
                items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
            })
        ).rejects.toThrow(/not authorized/i);
    });

    it("refuses a quantity greater than what was bought", async () => {
        const { order, product } = await makeDeliveredOrder(2);

        await expect(
            returnsService.requestReturn({
                orderId: order._id,
                userId,
                items: [{ productId: String(product._id), quantity: 5, reason: "damaged" }],
            })
        ).rejects.toThrow(/can still be returned/i);
    });

    /** Three requests for one item is the loophole this closes. */
    it("counts earlier requests against the remaining quantity", async () => {
        const { order, product } = await makeDeliveredOrder(2);

        await returnsService.requestReturn({
            orderId: order._id,
            userId,
            items: [{ productId: String(product._id), quantity: 2, reason: "damaged" }],
        });

        await expect(
            returnsService.requestReturn({
                orderId: order._id,
                userId,
                items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
            })
        ).rejects.toThrow(/only 0/i);
    });

    it("refuses once the window has closed", async () => {
        await settingsService.set("orders.returnWindowDays", 1);
        const { order, product } = await makeDeliveredOrder();

        await OrderModel.updateOne(
            { _id: order._id },
            { $set: { updatedAt: new Date(Date.now() - 5 * 86_400_000) } },
            { timestamps: false }
        );

        await expect(
            returnsService.requestReturn({
                orderId: order._id,
                userId,
                items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
            })
        ).rejects.toThrow(/close/i);
    });

    it("walks the lifecycle and restocks only what inspection allows", async () => {
        const { order, product } = await makeDeliveredOrder(2);
        const staff = new mongoose.Types.ObjectId();

        const request = await returnsService.requestReturn({
            orderId: order._id,
            userId,
            items: [{ productId: String(product._id), quantity: 2, reason: "damaged" }],
        });

        await returnsService.decide({ returnId: request._id, approved: true, staffId: staff });
        await returnsService.markReceived(request._id);

        const inspected = await returnsService.inspect({
            returnId: request._id,
            decisions: [{ productId: String(product._id), disposition: "damaged" }],
        });

        expect(inspected.refundAmount).toBe(200);

        // Written off, so it does not go back on the shelf — but it is still refunded.
        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(5);

        const refunded = await returnsService.refund({ returnId: request._id, reference: "re_123" });
        expect(refunded.status).toBe(RETURN_STATUS.REFUNDED);
        expect((await OrderModel.findById(order._id))!.status).toBe(ORDER_STATUS.REFUNDED);
    });

    it("restocks when inspection says the goods are fine", async () => {
        const { order, product } = await makeDeliveredOrder(1);
        const staff = new mongoose.Types.ObjectId();

        const request = await returnsService.requestReturn({
            orderId: order._id,
            userId,
            items: [{ productId: String(product._id), quantity: 1, reason: "changed_mind" }],
        });
        await returnsService.decide({ returnId: request._id, approved: true, staffId: staff });
        await returnsService.markReceived(request._id);
        await returnsService.inspect({
            returnId: request._id,
            decisions: [{ productId: String(product._id), disposition: "restock" }],
        });

        expect((await Product.findById(product._id))!.availableItems).toBe(6);
    });

    it("refuses to skip inspection", async () => {
        const { order, product } = await makeDeliveredOrder();
        const request = await returnsService.requestReturn({
            orderId: order._id,
            userId,
            items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
        });

        // Approving is not the same as agreeing the goods came back in a
        // refundable state, so the money must not move yet.
        await expect(returnsService.refund({ returnId: request._id })).rejects.toThrow(/cannot become/i);
    });

    it("refuses a refund larger than what was paid for the items", async () => {
        const { order, product } = await makeDeliveredOrder(1);
        const staff = new mongoose.Types.ObjectId();

        const request = await returnsService.requestReturn({
            orderId: order._id,
            userId,
            items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
        });
        await returnsService.decide({ returnId: request._id, approved: true, staffId: staff });
        await returnsService.markReceived(request._id);
        await returnsService.inspect({
            returnId: request._id,
            decisions: [{ productId: String(product._id), disposition: "restock" }],
        });

        await expect(
            returnsService.refund({ returnId: request._id, amount: 9999 })
        ).rejects.toThrow(/cannot exceed/i);
    });
});
