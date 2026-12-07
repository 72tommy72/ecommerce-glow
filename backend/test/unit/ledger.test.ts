import { describe, expect, it, beforeEach } from "vitest";
import mongoose from "mongoose";
import { walletService } from "../../src/modules/wallet/wallet.service.js";
import { WALLET_REASONS } from "../../src/modules/wallet/wallet.model.js";
import { loyaltyService } from "../../src/modules/loyalty/loyalty.service.js";
import { settingsService } from "../../src/modules/settings/settings.service.js";
import { Setting } from "../../src/modules/settings/settings.model.js";

describe("wallet", () => {
    it("derives the balance from its transactions", async () => {
        const user = new mongoose.Types.ObjectId();

        await walletService.credit({ userId: user, amount: 500, reason: WALLET_REASONS.REFUND });
        await walletService.credit({ userId: user, amount: 250, reason: WALLET_REASONS.MANUAL_CREDIT });
        await walletService.debit({ userId: user, amount: 100, reason: WALLET_REASONS.PURCHASE });

        expect(await walletService.balance(user)).toBe(650);
    });

    it("refuses to spend more than the balance", async () => {
        const user = new mongoose.Types.ObjectId();
        await walletService.credit({ userId: user, amount: 100, reason: WALLET_REASONS.REFUND });

        await expect(
            walletService.debit({ userId: user, amount: 200, reason: WALLET_REASONS.PURCHASE })
        ).rejects.toThrow(/insufficient/i);

        expect(await walletService.balance(user)).toBe(100);
    });

    /** A retried refund webhook must credit once, not twice. */
    it("credits a reference only once", async () => {
        const user = new mongoose.Types.ObjectId();

        const first = await walletService.credit({
            userId: user, amount: 300, reason: WALLET_REASONS.REFUND, reference: "refund:abc",
        });
        const second = await walletService.credit({
            userId: user, amount: 300, reason: WALLET_REASONS.REFUND, reference: "refund:abc",
        });

        expect(first).not.toBeNull();
        expect(second).toBeNull();
        expect(await walletService.balance(user)).toBe(300);
    });

    it("holds under concurrent duplicate credits", async () => {
        const user = new mongoose.Types.ObjectId();

        await Promise.allSettled(
            Array.from({ length: 10 }, () =>
                walletService.credit({
                    userId: user, amount: 50, reason: WALLET_REASONS.REFUND, reference: "same",
                })
            )
        );

        expect(await walletService.balance(user)).toBe(50);
    });
});

describe("loyalty", () => {
    beforeEach(async () => {
        await Setting.deleteMany({});
        settingsService.invalidate();
        await settingsService.set("loyalty.enabled", true);
        await settingsService.set("loyalty.pointsPerCurrencyUnit", 1);
    });

    it("awards points for an order", async () => {
        const user = new mongoose.Types.ObjectId();
        const order = new mongoose.Types.ObjectId();

        const points = await loyaltyService.accrueForOrder({ userId: user, orderId: order, orderTotal: 250 });

        expect(points).toBe(250);
        expect(await loyaltyService.balance(user)).toBe(250);
    });

    /** The unique index is the guard, not a lookup two webhooks would both pass. */
    it("awards only once per order, even concurrently", async () => {
        const user = new mongoose.Types.ObjectId();
        const order = new mongoose.Types.ObjectId();

        await Promise.allSettled(
            Array.from({ length: 5 }, () =>
                loyaltyService.accrueForOrder({ userId: user, orderId: order, orderTotal: 100 })
            )
        );

        expect(await loyaltyService.balance(user)).toBe(100);
    });

    it("reverses the accrual when the order is refunded", async () => {
        const user = new mongoose.Types.ObjectId();
        const order = new mongoose.Types.ObjectId();

        await loyaltyService.accrueForOrder({ userId: user, orderId: order, orderTotal: 100 });
        await loyaltyService.reverseForOrder({ userId: user, orderId: order });

        expect(await loyaltyService.balance(user)).toBe(0);
    });

    it("awards nothing while the programme is off", async () => {
        await settingsService.set("loyalty.enabled", false);

        const points = await loyaltyService.accrueForOrder({
            userId: new mongoose.Types.ObjectId(),
            orderId: new mongoose.Types.ObjectId(),
            orderTotal: 500,
        });

        expect(points).toBe(0);
    });

    it("refuses to redeem more points than are held", async () => {
        const user = new mongoose.Types.ObjectId();
        await loyaltyService.accrueForOrder({
            userId: user, orderId: new mongoose.Types.ObjectId(), orderTotal: 50,
        });

        await expect(loyaltyService.redeem({ userId: user, points: 500 })).rejects.toThrow(/not enough/i);
    });
});
