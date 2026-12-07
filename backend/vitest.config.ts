import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        globals: true,
        environment: "node",
        /*
         * Applied to process.env before any module is loaded, which matters:
         * config/env.ts reads these once at import time. Without a secret the
         * suite fails at the first login with "secretOrPrivateKey must have a
         * value" — a configuration gap in the harness, not in the code.
         *
         * These are throwaway values. The suite never talks to a real provider.
         */
        env: {
            NODE_ENV: "test",
            SECRET_KEY: "test-secret-key-not-used-anywhere-else-0123456789",
            CONNECTED_WITH_DB: "mongodb://127.0.0.1:27017/studio-test",
            FRONTEND_URL: "http://localhost:5173",
            ALLOWED_ORIGINS: "http://localhost:5173",
            // bcrypt runs on every register and login; 4 rounds keeps the
            // suite fast without changing what is under test.
            SALT_ROUNDS: "4",
        },
        include: ["test/**/*.test.ts"],
        // Integration tests talk to a real database and must not run in
        // parallel against the same collections.
        fileParallelism: false,
        coverage: {
            provider: "v8",
            include: ["src/modules/**/*.service.ts", "src/shared/**/*.ts"],
            exclude: ["**/*.model.ts", "**/*.router.ts", "**/*.validation.ts"],
        },
        setupFiles: ["test/setup.ts"],
        testTimeout: 60_000,
        hookTimeout: 60_000,
    },
});
