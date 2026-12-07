import mongoose, { type ClientSession } from "mongoose";

let transactionsSupported: boolean | null = null;

/**
 * Multi-document transactions need a replica set. A standalone `mongod` — which
 * is what most local installs are — rejects `startSession().startTransaction()`
 * outright, so the support is probed once and remembered.
 */
export const supportsTransactions = async (): Promise<boolean> => {
    if (transactionsSupported !== null) return transactionsSupported;

    try {
        const session = await mongoose.startSession();
        session.startTransaction();
        await session.abortTransaction();
        await session.endSession();
        transactionsSupported = true;
    } catch {
        transactionsSupported = false;
        console.warn(
            "⚠️  MongoDB is not a replica set, so transactions are unavailable. " +
                "Multi-write operations fall back to compensating actions. " +
                "Run a replica set in production."
        );
    }

    return transactionsSupported;
};

/**
 * Runs `work` inside a transaction when the deployment supports one, and
 * directly when it does not.
 *
 * The callback must accept an optional session and pass it to every write, so
 * the same code is correct in both modes. Where a transaction is unavailable
 * the caller is responsible for its own compensation — which is why the
 * critical paths in this codebase also use conditional atomic updates rather
 * than relying on the transaction alone.
 */
export const withTransaction = async <T>(
    work: (session?: ClientSession) => Promise<T>
): Promise<T> => {
    if (!(await supportsTransactions())) return work(undefined);

    const session = await mongoose.startSession();

    try {
        let result: T;
        await session.withTransaction(async () => {
            result = await work(session);
        });
        return result!;
    } finally {
        await session.endSession();
    }
};
