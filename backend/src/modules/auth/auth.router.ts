import type { Request } from "express";
import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { rateLimiter } from "../../middleware/security.middleware.js";
import {
    activateSchema,
    forgetPasswordSchema,
    loginSchema,
    registerSchema,
    resendActivationSchema,
    resetPasswordSchema,
} from "./auth.validation.js";
import {
    activatedAccount,
    getProfile,
    login,
    logout,
    logoutFromAllDevices,
    register,
    resendActivation,
    resetPassword,
    sendForgetPassword,
} from "./auth.controller.js";

const router = Router();

/** Brute-force protection for the credential endpoints. */
/**
 * Keyed on the caller *and* the account being tried.
 *
 * IP alone is defeated by a botnet spreading one password across many
 * addresses; identifier alone is defeated by one address spraying many
 * accounts. Counting both closes each other's gap.
 */
const credentialsLimiter = rateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: "too many attempts, please try again in a few minutes",
    keyBy: (req: Request) => {
        const ip = req.ip ?? "unknown";
        const identifier = String(req.body?.email ?? "").toLowerCase().slice(0, 120);
        return identifier ? `${ip}|${identifier}` : ip;
    },
});

/** POST /auth/register — create an account and send the activation email. */
router.post("/register", credentialsLimiter, isValid(registerSchema), register);

/** GET /auth/confirmEmail/:activationCode — activate an account. */
router.get("/confirmEmail/:activationCode", isValid(activateSchema), activatedAccount);

/** POST /auth/login — authenticate and issue a JWT. */
router.post("/login", credentialsLimiter, isValid(loginSchema), login);

/** POST /auth/resend-activation — issues a new confirmation link. */
router.post(
    "/resend-activation",
    credentialsLimiter,
    isValid(resendActivationSchema),
    resendActivation
);

/** PATCH /auth/forgetPassword — email a reset code. */
router.patch(
    "/forgetPassword",
    credentialsLimiter,
    isValid(forgetPasswordSchema),
    sendForgetPassword
);

/** PATCH /auth/resetPassword — set a new password using the reset code. */
router.patch("/resetPassword", credentialsLimiter, isValid(resetPasswordSchema), resetPassword);

/** GET /auth/me — the signed-in user, used to restore the session on refresh. */
router.get("/me", isAuthenticated, getProfile);

/** POST /auth/logout — kills the token of the current session. */
router.post("/logout", isAuthenticated, logout);

/** POST /auth/logout-all — kills every active session of the user. */
router.post("/logout-all", isAuthenticated, logoutFromAllDevices);

export default router;
