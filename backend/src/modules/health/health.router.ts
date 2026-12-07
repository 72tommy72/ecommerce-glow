import { Router } from "express";
import mongoose from "mongoose";
import { asyncHandler } from "../../shared/asyncHandler.js";

const router = Router();

const startedAt = Date.now();

/**
 * Liveness — is the process running.
 *
 * Deliberately touches nothing external. A liveness probe that checks the
 * database restarts every pod when the database has a slow minute, which turns
 * a degraded dependency into an outage.
 */
router.get("/live", (req, res) =>
    res.status(200).json({
        status: "ok",
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    })
);

/**
 * Readiness — should this instance receive traffic.
 *
 * This one does check dependencies, and answers 503 when it cannot serve, so
 * the load balancer stops sending requests it would only fail.
 */
router.get(
    "/ready",
    asyncHandler(async (req, res) => {
        const state = mongoose.connection.readyState;
        const database = state === 1 ? "up" : state === 2 ? "connecting" : "down";

        let ping: number | null = null;
        if (database === "up") {
            const startedPing = Date.now();
            try {
                await mongoose.connection.db?.admin().ping();
                ping = Date.now() - startedPing;
            } catch {
                ping = null;
            }
        }

        const healthy = database === "up" && ping !== null;

        return res.status(healthy ? 200 : 503).json({
            status: healthy ? "ok" : "degraded",
            checks: { database, databasePingMs: ping },
        });
    })
);

export default router;
