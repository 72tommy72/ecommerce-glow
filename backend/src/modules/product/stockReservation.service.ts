import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { settingsService } from "../settings/settings.service.js";
import { productRepository } from "./product.repository.js";
import { StockReservation, type StockReservationDocument } from "./stockReservation.model.js";

export interface ReservationLine {
    productId: ObjectIdLike;
    quantity: number;
    name: string;
}

/**
 * Takes stock for an order and records why it was taken.
 *
 * The decrement itself is the conditional atomic update in the repository, so
 * two concurrent checkouts cannot both take the last unit. The reservation row
 * exists so the take can be undone by a sweeper without guessing.
 */
const reserve = async (
    orderId: ObjectIdLike,
    lines: ReservationLine[]
): Promise<StockReservationDocument[]> => {
    const minutes = await settingsService.get<number>("inventory.reservationMinutes");
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);

    const created: StockReservationDocument[] = [];

    for (const line of lines) {
        const updated = await productRepository.decreaseStock(line.productId, line.quantity);

        if (!updated) {
            // Put back everything this attempt already took, then fail.
            await releaseMany(created);
            throw AppError.conflict(`${line.name} sold out while you were checking out`);
        }

        created.push(
            (await StockReservation.create({
                order: orderId,
                productId: line.productId,
                quantity: line.quantity,
                expiresAt,
            })) as StockReservationDocument
        );
    }

    return created;
};

const releaseMany = async (reservations: StockReservationDocument[]): Promise<void> => {
    for (const reservation of reservations) {
        if (reservation.status !== "active") continue;

        await productRepository.increaseStock(reservation.productId, reservation.quantity);
        reservation.status = "released";
        await reservation.save();
    }
};

/** Payment landed: the stock is gone for good, so the claim is closed. */
const commit = async (orderId: ObjectIdLike): Promise<void> => {
    await StockReservation.updateMany(
        { order: orderId, status: "active" },
        { status: "committed" }
    );
};

/** The order died: whatever it was holding goes back on the shelf. */
const release = async (orderId: ObjectIdLike): Promise<void> => {
    const reservations = (await StockReservation.find({
        order: orderId,
        status: "active",
    })) as StockReservationDocument[];

    await releaseMany(reservations);
};

/**
 * Releases everything past its expiry.
 *
 * Each row is claimed with a conditional update before the stock is returned,
 * so two workers running the sweeper cannot both credit the same reservation.
 */
const sweepExpired = async (): Promise<number> => {
    const expired = (await StockReservation.find({
        status: "active",
        expiresAt: { $lt: new Date() },
    }).limit(200)) as StockReservationDocument[];

    let released = 0;

    for (const reservation of expired) {
        const claimed = await StockReservation.updateOne(
            { _id: reservation._id, status: "active" },
            { status: "released" }
        );

        if (claimed.modifiedCount !== 1) continue;

        await productRepository.increaseStock(reservation.productId, reservation.quantity);
        released += 1;
    }

    return released;
};

const activeForOrder = (orderId: ObjectIdLike) =>
    StockReservation.countDocuments({ order: orderId, status: "active" });

export const stockReservationService = {
    reserve,
    commit,
    release,
    sweepExpired,
    activeForOrder,
};
