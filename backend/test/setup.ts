import "./models.js";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, afterEach } from "vitest";

if (!process.env.SECRET_KEY) {
    throw new Error(
        "SECRET_KEY is not set for the test run. It comes from `test.env` in " +
            "vitest.config.ts; without it every authenticated test fails at login."
    );
}

let server: MongoMemoryReplSet;

/**
 * A replica set rather than a standalone, because the code under test uses
 * transactions where they are available and a standalone would silently take
 * the fallback path — testing the branch that production does not run.
 */
beforeAll(async () => {
    server = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(server.getUri());
}, 60_000);

afterEach(async () => {
    // Between tests the database is emptied rather than recreated: dropping a
    // database also drops its indexes, and several of the guarantees under test
    // are enforced by unique indexes.
    const collections = await mongoose.connection.db!.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
    await mongoose.disconnect();
    await server.stop();
});
