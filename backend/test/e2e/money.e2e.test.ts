import { describe, expect, it, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { getApp, auth, registerAndLogin, seedProduct, seedTaxonomy } from "../helpers/api.js";
import { OrderModel } from "../../src/modules/order/order.model.js";
import { Product } from "../../src/modules/product/product.model.js";
import { Setting } from "../../src/modules/settings/settings.model.js";
import { settingsService } from "../../src/modules/settings/settings.service.js";
import { ORDER_STATUS, USER_ROLES } from "../../src/shared/constants.js";

const deliveredOrder = async () => {
    const customer = await registerAndLogin();
    const staff = await registerAndLogin({ role: USER_ROLES.SUPPORT });
    const taxonomy = await seedTaxonomy(customer.id);
    const product = await seedProduct(customer.id, taxonomy);

    await request(getApp())
        .post("/cart")
        .set(auth(customer.token))
        .send({ productId: String(product._id), quantity: 2 });
    await request(getApp()).post("/order").set(auth(customer.token)).send({
        address: "10 Somewhere Street, Cairo",
        phone: "01012345678",
        payment: "cash",
    });

    const order = await OrderModel.findOne({ user: customer.id });
    for (const status of [ORDER_STATUS.SHIPPED, ORDER_STATUS.DELIVERED]) {
        await request(getApp())
            .patch(`/order/${order!._id}/status`)
            .set(auth(staff.token))
            .send({ status });
    }

    return { customer, staff, product, order: order! };
};

describe("E2E — returns and refunds", () => {
    beforeEach(async () => {
        await Setting.deleteMany({});
        settingsService.invalidate();
    });

    it("walks request → approve → receive → inspect → refund", async () => {
        const { customer, staff, product, order } = await deliveredOrder();
        const finance = await registerAndLogin({ role: USER_ROLES.FINANCE });

        const opened = await request(getApp())
            .post("/returns")
            .set(auth(customer.token))
            .send({
                orderId: String(order._id),
                items: [{ productId: String(product._id), quantity: 2, reason: "damaged" }],
            });
        expect(opened.status).toBe(201);
        const returnId = opened.body.data._id;

        expect(
            (await request(getApp())
                .post(`/returns/${returnId}/decision`)
                .set(auth(staff.token))
                .send({ approved: true })).status
        ).toBe(200);

        expect(
            (await request(getApp()).post(`/returns/${returnId}/receipt`).set(auth(staff.token))).status
        ).toBe(200);

        const inspected = await request(getApp())
            .post(`/returns/${returnId}/inspection`)
            .set(auth(staff.token))
            .send({ decisions: [{ productId: String(product._id), disposition: "restock" }] });
        expect(inspected.status).toBe(200);
        expect(inspected.body.data.refundAmount).toBe(200);

        // Restocked, so the units are back on the shelf.
        expect((await Product.findById(product._id))!.availableItems).toBe(10);

        // Support decides the return; only finance moves the money.
        const denied = await request(getApp())
            .post(`/returns/${returnId}/refund`)
            .set(auth(staff.token))
            .send({ reference: "re_test" });
        expect(denied.status).toBe(403);

        const refunded = await request(getApp())
            .post(`/returns/${returnId}/refund`)
            .set(auth(finance.token))
            .send({ reference: "re_test" });
        expect(refunded.status).toBe(200);

        expect((await OrderModel.findById(order._id))!.status).toBe(ORDER_STATUS.REFUNDED);
    });

    it("does not restock what inspection writes off", async () => {
        const { customer, staff, product, order } = await deliveredOrder();

        const opened = await request(getApp())
            .post("/returns")
            .set(auth(customer.token))
            .send({
                orderId: String(order._id),
                items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
            });
        const returnId = opened.body.data._id;

        await request(getApp())
            .post(`/returns/${returnId}/decision`)
            .set(auth(staff.token))
            .send({ approved: true });
        await request(getApp()).post(`/returns/${returnId}/receipt`).set(auth(staff.token));
        await request(getApp())
            .post(`/returns/${returnId}/inspection`)
            .set(auth(staff.token))
            .send({ decisions: [{ productId: String(product._id), disposition: "damaged" }] });

        // 10 − 2 sold, and the damaged unit does not come back.
        expect((await Product.findById(product._id))!.availableItems).toBe(8);
    });

    it("refuses a return opened by someone else", async () => {
        const { product, order } = await deliveredOrder();
        const stranger = await registerAndLogin();

        const response = await request(getApp())
            .post("/returns")
            .set(auth(stranger.token))
            .send({
                orderId: String(order._id),
                items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
            });

        expect(response.status).toBe(403);
    });

    it("refuses to refund before inspection", async () => {
        const { customer, product, order } = await deliveredOrder();
        const finance = await registerAndLogin({ role: USER_ROLES.FINANCE });

        const opened = await request(getApp())
            .post("/returns")
            .set(auth(customer.token))
            .send({
                orderId: String(order._id),
                items: [{ productId: String(product._id), quantity: 1, reason: "damaged" }],
            });

        const response = await request(getApp())
            .post(`/returns/${opened.body.data._id}/refund`)
            .set(auth(finance.token))
            .send({});

        expect(response.status).toBeGreaterThanOrEqual(400);
    });
});

describe("E2E — wallet, loyalty and gift cards", () => {
    beforeEach(async () => {
        await Setting.deleteMany({});
        settingsService.invalidate();
    });

    it("issues a gift card, redeems it into the wallet, and refuses a second redemption", async () => {
        const admin = await registerAndLogin({ role: USER_ROLES.ADMIN });
        const customer = await registerAndLogin();

        const issued = await request(getApp())
            .post("/giftcard")
            .set(auth(admin.token))
            .send({ amount: 500 });
        expect(issued.status).toBe(201);

        const code = issued.body.code;
        expect(code).toBeTruthy();

        const checked = await request(getApp()).post("/giftcard/check").send({ code });
        expect(checked.status).toBe(200);
        expect(checked.body.data.balance).toBe(500);

        const redeemed = await request(getApp())
            .post("/giftcard/redeem")
            .set(auth(customer.token))
            .send({ code });
        expect(redeemed.status).toBe(200);
        expect(redeemed.body.data.walletBalance).toBe(500);

        const again = await request(getApp())
            .post("/giftcard/redeem")
            .set(auth(customer.token))
            .send({ code });
        expect(again.status).toBeGreaterThanOrEqual(400);
    });

    it("refuses an unknown gift card code", async () => {
        const customer = await registerAndLogin();

        const response = await request(getApp())
            .post("/giftcard/redeem")
            .set(auth(customer.token))
            .send({ code: "AAAA-BBBB-CCCC" });

        expect(response.status).toBe(404);
    });

    it("keeps a customer out of the wallet adjustment endpoint", async () => {
        const customer = await registerAndLogin();

        const response = await request(getApp())
            .post("/wallet/adjust")
            .set(auth(customer.token))
            .send({ userId: String(customer.id), amount: 100_000, direction: "credit" });

        expect(response.status).toBe(403);
    });

    it("awards loyalty points on delivery, not before", async () => {
        await settingsService.set("loyalty.enabled", true);
        await settingsService.set("loyalty.pointsPerCurrencyUnit", 1);

        const customer = await registerAndLogin();
        const staff = await registerAndLogin({ role: USER_ROLES.SUPPORT });
        const taxonomy = await seedTaxonomy(customer.id);
        const product = await seedProduct(customer.id, taxonomy);

        await request(getApp())
            .post("/cart")
            .set(auth(customer.token))
            .send({ productId: String(product._id), quantity: 1 });
        await request(getApp()).post("/order").set(auth(customer.token)).send({
            address: "10 Somewhere Street, Cairo",
            phone: "01012345678",
            payment: "cash",
        });

        const beforeDelivery = await request(getApp()).get("/loyalty").set(auth(customer.token));
        expect(beforeDelivery.body.balance).toBe(0);

        const order = await OrderModel.findOne({ user: customer.id });
        for (const status of [ORDER_STATUS.SHIPPED, ORDER_STATUS.DELIVERED]) {
            await request(getApp())
                .patch(`/order/${order!._id}/status`)
                .set(auth(staff.token))
                .send({ status });
        }

        const afterDelivery = await request(getApp()).get("/loyalty").set(auth(customer.token));
        expect(afterDelivery.body.balance).toBe(100);
    });
});
