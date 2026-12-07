import mongoose, { type Connection } from "mongoose";
import { env } from "./env.js";

/**
 * Opens (and reuses) the MongoDB connection. Reusing an open connection is
 * required on serverless platforms where the module is evaluated again on
 * every cold start.
 */
export const connectDB = async (): Promise<Connection> => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    try {
        await mongoose.connect(env.database.uri);
        console.log("✅ Database connection established");

        if (!env.isProduction) await syncIndexes();

        return mongoose.connection;
    } catch (error) {
        console.error("❌ Database connection failed:", (error as Error).message);
        throw error;
    }
};

/**
 * Reconciles the indexes in MongoDB with the ones the schemas declare.
 *
 * Removing `unique: true` from a field does not remove the index that was
 * already built from it — the constraint keeps rejecting writes long after the
 * line is gone, which is exactly how `userName_1` outlived its own definition.
 *
 * Development only. `syncIndexes` **drops** indexes a schema no longer
 * declares, and doing that automatically against production data is how a
 * deploy takes out query performance without anyone deciding to.
 */
const syncIndexes = async (): Promise<void> => {
    const models = Object.values(mongoose.models);

    const results = await Promise.allSettled(models.map((model) => model.syncIndexes()));

    const dropped = results.flatMap((result) =>
        result.status === "fulfilled" ? result.value : []
    );

    if (dropped.length) {
        console.log(`🔄 dropped stale index(es): ${dropped.join(", ")}`);
    }

    results
        .filter((result): result is PromiseRejectedResult => result.status === "rejected")
        .forEach((result) => {
            console.warn("⚠️  index sync failed:", (result.reason as Error).message);
        });
};

export const disconnectDB = async (): Promise<void> => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
};
