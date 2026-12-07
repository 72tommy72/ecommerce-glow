import { describe, expect, it, beforeEach } from "vitest";
import mongoose from "mongoose";
import { Product } from "../../src/modules/product/product.model.js";
import { productRepository } from "../../src/modules/product/product.repository.js";
import { StockReservation } from "../../src/modules/product/stockReservation.model.js";
import { stockReservationService } from "../../src/modules/product/stockReservation.service.js";
import { Setting } from "../../src/modules/settings/settings.model.js";
import { settingsService } from "../../src/modules/settings/settings.service.js";

const makeProduct = (availableItems: number) =>
    Product.create({
        name: "Test Object",
        description: "a thing",
        price: 100,
        availableItems,
        cloudFolder: "test",
        defaultImage: { url: "http://x/y.png", id: "y" },
        createdBy: new mongoose.Types.ObjectId(),
        category: new mongoose.Types.ObjectId(),
        subCategory: new mongoose.Types.ObjectId(),
        brand: new mongoose.Types.ObjectId(),
    });

describe("stock decrement", () => {
    beforeEach(() => settingsService.invalidate());

    it("takes stock when there is enough", async () => {
        const product = await makeProduct(10);

        const updated = await productRepository.decreaseStock(product._id, 3);

        expect(updated).not.toBeNull();
        expect(updated!.availableItems).toBe(7);
        expect(updated!.soldItems).toBe(3);
    });

    it("refuses rather than going negative", async () => {
        const product = await makeProduct(2);

        const updated = await productRepository.decreaseStock(product._id, 5);

        expect(updated).toBeNull();
        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(2);
    });

    /**
     * The regression this whole design exists for: an availability check
     * followed by an unconditional decrement lets both callers win.
     */
    it("lets exactly one of fifty concurrent buyers take the last unit", async () => {
        const product = await makeProduct(1);

        const results = await Promise.all(
            Array.from({ length: 50 }, () => productRepository.decreaseStock(product._id, 1))
        );

        const winners = results.filter((result) => result !== null);
        expect(winners).toHaveLength(1);

        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(0);
        expect(fresh!.soldItems).toBe(1);
    });

    it("never oversells under mixed quantities", async () => {
        const product = await makeProduct(10);

        const results = await Promise.all(
            Array.from({ length: 30 }, (_, index) =>
                productRepository.decreaseStock(product._id, (index % 3) + 1)
            )
        );

        const taken = results.reduce((total, result, index) => {
            return result ? total + ((index % 3) + 1) : total;
        }, 0);

        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(10 - taken);
        expect(fresh!.availableItems).toBeGreaterThanOrEqual(0);
    });
});

describe("stock reservations", () => {
    beforeEach(async () => {
        settingsService.invalidate();
        await Setting.deleteMany({});
    });

    it("holds stock and records why", async () => {
        const product = await makeProduct(5);
        const orderId = new mongoose.Types.ObjectId();

        await stockReservationService.reserve(orderId, [
            { productId: product._id, quantity: 2, name: "Test Object" },
        ]);

        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(3);

        const reservations = await StockReservation.find({ order: orderId });
        expect(reservations).toHaveLength(1);
        expect(reservations[0]!.status).toBe("active");
    });

    it("puts back everything it already took when a later line fails", async () => {
        const plenty = await makeProduct(10);
        const scarce = await makeProduct(1);
        const orderId = new mongoose.Types.ObjectId();

        await expect(
            stockReservationService.reserve(orderId, [
                { productId: plenty._id, quantity: 4, name: "Plenty" },
                { productId: scarce._id, quantity: 5, name: "Scarce" },
            ])
        ).rejects.toThrow(/sold out/i);

        // The first line must not stay taken for an order that never existed.
        const freshPlenty = await Product.findById(plenty._id);
        expect(freshPlenty!.availableItems).toBe(10);

        const freshScarce = await Product.findById(scarce._id);
        expect(freshScarce!.availableItems).toBe(1);
    });

    it("returns stock when a reservation is released", async () => {
        const product = await makeProduct(5);
        const orderId = new mongoose.Types.ObjectId();

        await stockReservationService.reserve(orderId, [
            { productId: product._id, quantity: 3, name: "Test Object" },
        ]);
        await stockReservationService.release(orderId);

        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(5);
        expect((await StockReservation.findOne({ order: orderId }))!.status).toBe("released");
    });

    it("keeps stock when a reservation is committed", async () => {
        const product = await makeProduct(5);
        const orderId = new mongoose.Types.ObjectId();

        await stockReservationService.reserve(orderId, [
            { productId: product._id, quantity: 3, name: "Test Object" },
        ]);
        await stockReservationService.commit(orderId);
        await stockReservationService.release(orderId);

        // Releasing after a commit must be a no-op, not a free refill.
        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(2);
    });

    it("sweeps expired reservations and returns their stock exactly once", async () => {
        const product = await makeProduct(5);
        const orderId = new mongoose.Types.ObjectId();

        await stockReservationService.reserve(orderId, [
            { productId: product._id, quantity: 2, name: "Test Object" },
        ]);
        await StockReservation.updateMany({ order: orderId }, { expiresAt: new Date(Date.now() - 1000) });

        // Two sweepers racing must not credit the same reservation twice.
        const [first, second] = await Promise.all([
            stockReservationService.sweepExpired(),
            stockReservationService.sweepExpired(),
        ]);

        expect(first + second).toBe(1);
        const fresh = await Product.findById(product._id);
        expect(fresh!.availableItems).toBe(5);
    });

    it("leaves unexpired reservations alone", async () => {
        const product = await makeProduct(5);
        await stockReservationService.reserve(new mongoose.Types.ObjectId(), [
            { productId: product._id, quantity: 2, name: "Test Object" },
        ]);

        expect(await stockReservationService.sweepExpired()).toBe(0);
        expect((await Product.findById(product._id))!.availableItems).toBe(3);
    });
});
