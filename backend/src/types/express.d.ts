import type { UserDocument } from "../modules/user/user.model.js";

/**
 * `isAuthenticated` attaches the signed-in user and the raw token to the
 * request, so every downstream handler can read them type-safely.
 */
declare global {
    namespace Express {
        interface Request {
            user?: UserDocument;
            token?: string;
            /** Set by the requestId middleware, present on every request. */
            requestId?: string;
            /** Shared across every request caused by one client action. */
            correlationId?: string;
        }
    }
}

export {};
