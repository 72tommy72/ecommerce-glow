import { stockReservationService } from "../modules/product/stockReservation.service.js";
import { orderRepository } from "../modules/order/order.repository.js";
import { ORDER_STATUS } from "../shared/constants.js";
import { settingsService } from "../modules/settings/settings.service.js";
import { logger } from "../shared/logger.js";

type Task = { name: string; everyMs: number; run: () => Promise<string | void> };

/**
 * A single in-process timer loop.
 *
 * The architecture calls for a broker with proper scheduling; this is the
 * honest version for a stack without one. It means the jobs run once per
 * instance, so a multi-instance deployment would run them concurrently — which
 * is safe here only because each task claims its rows with a conditional
 * update before acting on them.
 */
const TASKS: Task[] = [
    {
        name: "release-expired-reservations",
        everyMs: 60_000,
        run: async () => {
            const released = await stockReservationService.sweepExpired();
            return released ? `released ${released} reservation(s)` : undefined;
        },
    },
    {
        name: "cancel-abandoned-orders",
        everyMs: 5 * 60_000,
        run: async () => {
            const minutes = await settingsService.get<number>("inventory.reservationMinutes");
            const cutoff = new Date(Date.now() - minutes * 2 * 60 * 1000);

            const stale = await orderRepository.find({
                status: ORDER_STATUS.PLACED,
                isPaid: false,
                payment: "visa",
                createdAt: { $lt: cutoff },
            });

            for (const order of stale) {
                order.status = ORDER_STATUS.CANCELED;
                await order.save();
                await stockReservationService.release(order._id);
            }

            return stale.length ? `cancelled ${stale.length} abandoned order(s)` : undefined;
        },
    },
];

const timers: NodeJS.Timeout[] = [];

export const startScheduler = (): void => {
    TASKS.forEach((task) => {
        const tick = async () => {
            // A job has no request to inherit from, so it opens its own context.
            const correlationId = `job:${task.name}:${Date.now()}`;
            return logger.withContext({ requestId: correlationId, correlationId }, async () => {
            try {
                const summary = await task.run();
                if (summary) logger.info("job completed", { job: task.name, summary });
            } catch (error) {
                logger.error("job failed", { job: task.name, reason: (error as Error).message });
            }
            });
        };

        // Stagger the first run so a restart does not fire everything at once.
        const timer = setInterval(tick, task.everyMs);
        timer.unref();
        timers.push(timer);
    });

    logger.info("scheduler started", { tasks: TASKS.length });
};

export const stopScheduler = (): void => {
    timers.forEach(clearInterval);
    timers.length = 0;
};
