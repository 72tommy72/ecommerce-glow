import { asyncHandler } from "../shared/asyncHandler.js";
import { AppError } from "../shared/appError.js";
import { roleHas, type Permission } from "../shared/permissions.js";

/**
 * Guards a route by permission rather than by role name.
 *
 * `isAuthenticated` must run first. Several permissions may be passed, and the
 * caller needs all of them — the "any of" case has not come up and adding it
 * speculatively invites routes that are looser than they look.
 */
export const requirePermission = (...required: Permission[]) =>
    asyncHandler(async (req, res, next) => {
        if (!req.user) {
            return next(AppError.unauthorized("valid token is required"));
        }

        const missing = required.filter((permission) => !roleHas(req.user!.role, permission));

        if (missing.length > 0) {
            return next(AppError.forbidden("you are not allowed to access this"));
        }

        return next();
    });
