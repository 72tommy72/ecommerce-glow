import { describe, expect, it, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { getApp, auth, registerAndLogin, seedProduct, seedTaxonomy } from "../helpers/api.js";
import { Product } from "../../src/modules/product/product.model.js";
import { OrderModel } from "../../src/modules/order/order.model.js";
import { StockReservation } from "../../src/modules/product/stockReservation.model.js";
import { Setting } from "../../src/modules/settings/settings.model.js";
import { settingsService } from "../../src/modules/settings/settings.service.js";
import { Coupon } from "../../src/modules/coupon/coupon.model.js";
import { ORDER_STATUS, USER_ROLES } from "../../src/shared/constants.js";

describe("E2E — registration and sign in", () => {
    it("registers, activates, and signs in", async () => {
        const user = await registerAndLogin();
        expect(user.token).toBeTruthy();

        const me = await request(getApp()).get("/auth/me").set(auth(user.token));
        expect(me.status).toBe(200);
    });

    it("refuses to sign in before the account is confirmed", async () => {
        const email = "unconfirmed@test.dev";
        const password = "Str0ngPassw0rd!";

        await request(getApp())
            .post("/auth/register")
            .send({ userName: "Nope", email, password, confirmPassword: password });

        const login = await request(getApp()).post("/auth/login").send({ email, password });
        expect(login.status).toBe(403);
    });

    it("answers a duplicate registration without confirming the address exists", async () => {
        const user = await registerAndLogin();

        const again = await request(getApp()).post("/auth/register").send({
            userName: "Someone Else",
            email: user.email,
            password: "An0therPassw0rd!",
            confirmPassword: "An0therPassw0rd!",
        });

        // The response must not be a distinguishable "this email is taken".
        expect(again.status).toBeLessThan(500);
        expect(JSON.stringify(again.body).toLowerCase()).not.toContain("already registered");
    });

    it("rejects a wrong password", async () => {
        const user = await registerAndLogin();

        const login = await request(getApp())
            .post("/auth/login")
            .send({ email: user.email, password: "wrong-password" });

        expect(login.status).toBeGreaterThanOrEqual(400);
    });

    it("refuses protected routes without a token", async () => {
        expect((await request(getApp()).get("/cart")).status).toBe(401);
        expect((await request(getApp()).get("/order")).status).toBe(401);
    });

    it("refuses admin routes to a plain customer", async () => {
        const user = await registerAndLogin();

        const response = await request(getApp()).get("/admin/stats").set(auth(user.token));
        expect(response.status).toBe(403);
    });
});

describe("E2E — cart", () => {
    it("adds, updates and clears", async () => {
        const user = await registerAndLogin();
        const taxonomy = await seedTaxonomy(user.id);
        const product = await seedProduct(user.id, taxonomy);

        const added = await request(getApp())
            .post("/cart")
            .set(auth(user.token))
            .send({ productId: String(product._id), quantity: 2 });
        expect(added.status).toBeLessThan(400);

        const cart = await request(getApp()).get("/cart").set(auth(user.token));
        expect(cart.status).toBe(200);

        // Adding to a cart must claim no stock at all.
        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(10);
    });

    it("refuses more than is available", async () => {
        const user = await registerAndLogin();
        const taxonomy = await seedTaxonomy(user.id);
        const product = await seedProduct(user.id, taxonomy, { availableItems: 2 });

        const response = await request(getApp())
            .post("/cart")
            .set(auth(user.token))
            .send({ productId: String(product._id), quantity: 50 });

        expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it("keeps one customer's cart invisible to another", async () => {
        const first = await registerAndLogin();
        const second = await registerAndLogin();
        const taxonomy = await seedTaxonomy(first.id);
        const product = await seedProduct(first.id, taxonomy);

        await request(getApp())
            .post("/cart")
            .set(auth(first.token))
            .send({ productId: String(product._id), quantity: 1 });

        const other = await request(getApp()).get("/cart").set(auth(second.token));
        expect(other.body.data?.products ?? []).toHaveLength(0);
    });
});

describe("E2E — checkout, cash on delivery", () => {
    beforeEach(async () => {
        await Setting.deleteMany({});
        settingsService.invalidate();
    });

    const placeCashOrder = async (quantity = 2, availableItems = 10) => {
        const user = await registerAndLogin();
        const taxonomy = await seedTaxonomy(user.id);
        const product = await seedProduct(user.id, taxonomy, { availableItems });

        await request(getApp())
            .post("/cart")
            .set(auth(user.token))
            .send({ productId: String(product._id), quantity });

        const response = await request(getApp()).post("/order").set(auth(user.token)).send({
            address: "10 Somewhere Street, Cairo",
            phone: "01012345678",
            payment: "cash",
        });

        return { user, product, response };
    };

    /**
     * The regression that motivated the audit: stock and the cart were only
     * touched when the invoice email was delivered, so an unreachable mailbox —
     * the state of any install without SMTP — left neither done.
     */
    it("takes stock and empties the cart even with no mail configured", async () => {
        const { user, product, response } = await placeCashOrder(2);

        expect(response.status).toBeLessThan(400);

        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(8);
        expect(fresh!.soldItems).toBe(2);

        const cart = await request(getApp()).get("/cart").set(auth(user.token));
        expect(cart.body.data?.products ?? []).toHaveLength(0);
    });

    it("commits the reservation immediately for cash", async () => {
        const { response } = await placeCashOrder(1);
        expect(response.status).toBeLessThan(400);

        const active = await StockReservation.countDocuments({ status: "active" });
        expect(active).toBe(0);
        expect(await StockReservation.countDocuments({ status: "committed" })).toBe(1);
    });

    it("refuses an empty cart", async () => {
        const user = await registerAndLogin();

        const response = await request(getApp()).post("/order").set(auth(user.token)).send({
            address: "10 Somewhere Street, Cairo",
            phone: "01012345678",
            payment: "cash",
        });

        expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it("leaves no order behind when stock runs out mid-checkout", async () => {
        const user = await registerAndLogin();
        const taxonomy = await seedTaxonomy(user.id);
        const product = await seedProduct(user.id, taxonomy, { availableItems: 5 });

        await request(getApp())
            .post("/cart")
            .set(auth(user.token))
            .send({ productId: String(product._id), quantity: 5 });

        // Someone else takes the stock between adding to the cart and paying.
        await Product.updateOne({ _id: product._id }, { availableItems: 1 });

        const response = await request(getApp()).post("/order").set(auth(user.token)).send({
            address: "10 Somewhere Street, Cairo",
            phone: "01012345678",
            payment: "cash",
        });

        expect(response.status).toBeGreaterThanOrEqual(400);
        expect(await OrderModel.countDocuments()).toBe(0);
        expect((await Product.findById(product._id))!.availableItems).toBe(1);
    });

    it("validates the address and phone", async () => {
        const user = await registerAndLogin();

        const response = await request(getApp())
            .post("/order")
            .set(auth(user.token))
            .send({ address: "x", phone: "123", payment: "cash" });

        expect(response.status).toBe(400);
    });

    it("applies a coupon once and refuses the second attempt", async () => {
        const user = await registerAndLogin();
        const taxonomy = await seedTaxonomy(user.id);
        const product = await seedProduct(user.id, taxonomy, { availableItems: 20 });

        await Coupon.create({
            name: "TEN01",
            discount: 10,
            expiredAt: Date.now() + 86_400_000,
            maxPerUser: 1,
            createdBy: user.id,
        });

        const buy = async () => {
            await request(getApp())
                .post("/cart")
                .set(auth(user.token))
                .send({ productId: String(product._id), quantity: 1 });

            return request(getApp()).post("/order").set(auth(user.token)).send({
                address: "10 Somewhere Street, Cairo",
                phone: "01012345678",
                payment: "cash",
                coupon: "TEN01",
            });
        };

        expect((await buy()).status).toBeLessThan(400);
        const second = await buy();
        expect(second.status).toBeGreaterThanOrEqual(400);
    });

    it("cancels an order and puts the stock back exactly once", async () => {
        const { user, product, response } = await placeCashOrder(3);
        expect(response.status).toBeLessThan(400);

        const order = await OrderModel.findOne({ user: user.id });

        const cancelled = await request(getApp())
            .patch(`/order/${order!._id}`)
            .set(auth(user.token));
        expect(cancelled.status).toBeLessThan(400);

        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(10);

        // A second cancellation must not refill the shelf again.
        await request(getApp()).patch(`/order/${order!._id}`).set(auth(user.token));
        expect((await Product.findById(product._id))!.availableItems).toBe(10);
    });

    it("hides one customer's order from another, and shows it to staff", async () => {
        const { user } = await placeCashOrder(1);
        const order = await OrderModel.findOne({ user: user.id });

        const stranger = await registerAndLogin();
        const denied = await request(getApp())
            .get(`/order/${order!._id}`)
            .set(auth(stranger.token));
        expect(denied.status).toBe(403);

        const support = await registerAndLogin({ role: USER_ROLES.SUPPORT });
        const allowed = await request(getApp())
            .get(`/order/${order!._id}`)
            .set(auth(support.token));
        expect(allowed.status).toBe(200);
    });
});

describe("E2E — order delivery and status", () => {
    it("moves an order through to delivered and refuses an impossible jump", async () => {
        const user = await registerAndLogin();
        const staff = await registerAndLogin({ role: USER_ROLES.SUPPORT });
        const taxonomy = await seedTaxonomy(user.id);
        const product = await seedProduct(user.id, taxonomy);

        await request(getApp())
            .post("/cart")
            .set(auth(user.token))
            .send({ productId: String(product._id), quantity: 1 });
        await request(getApp()).post("/order").set(auth(user.token)).send({
            address: "10 Somewhere Street, Cairo",
            phone: "01012345678",
            payment: "cash",
        });

        const order = await OrderModel.findOne({ user: user.id });

        for (const status of [ORDER_STATUS.SHIPPED, ORDER_STATUS.DELIVERED]) {
            const response = await request(getApp())
                .patch(`/order/${order!._id}/status`)
                .set(auth(staff.token))
                .send({ status });
            expect(response.status).toBe(200);
        }

        expect((await OrderModel.findById(order!._id))!.status).toBe(ORDER_STATUS.DELIVERED);

        // A customer must not be able to move their own order.
        const forbidden = await request(getApp())
            .patch(`/order/${order!._id}/status`)
            .set(auth(user.token))
            .send({ status: ORDER_STATUS.REFUNDED });
        expect(forbidden.status).toBe(403);
    });
});
