import type { Server } from "node:http";
import { createApp } from "./app.js";
import { connectDB, disconnectDB } from "./config/database.js";
import { assertRequiredEnv, env } from "./config/env.js";
import { initPassport } from "./config/passport.js";
import { startScheduler, stopScheduler } from "./jobs/scheduler.js";

/**
 * Closes the server to new connections, lets in-flight requests finish, then
 * releases the database. A container killed mid-request loses that request; one
 * that drains does not, which is what makes a rolling deploy invisible.
 */
const shutdown = async (server: Server, signal: string): Promise<void> => {
    console.log(`\n${signal} received, draining…`);

    stopScheduler();

    const forced = setTimeout(() => {
        console.error("❌ drain timed out after 15s, exiting anyway");
        process.exit(1);
    }, 15_000);
    forced.unref();

    server.close(async () => {
        try {
            await disconnectDB();
            console.log("✅ shutdown complete");
            process.exit(0);
        } catch (error) {
            console.error("❌ shutdown failed:", (error as Error).message);
            process.exit(1);
        }
    });
};

const bootstrap = async (): Promise<void> => {
    assertRequiredEnv();
    await connectDB();
    await initPassport();

    const app = createApp();

    const server = app.listen(env.port, () => {
        startScheduler();
        console.log(`✅ Server running at http://localhost:${env.port}`);
    });

    (["SIGTERM", "SIGINT"] as const).forEach((signal) => {
        process.on(signal, () => void shutdown(server, signal));
    });

    // An unhandled rejection leaves the process in an unknown state. Log it and
    // let the orchestrator restart rather than continuing on a corrupt one.
    process.on("unhandledRejection", (reason) => {
        console.error("❌ unhandled rejection:", reason);
        void shutdown(server, "unhandledRejection");
    });

    process.on("uncaughtException", (error) => {
        console.error("❌ uncaught exception:", error);
        process.exit(1);
    });
};

bootstrap().catch((error: Error) => {
    console.error("❌ Failed to start the server:", error.message);
    process.exit(1);
});
