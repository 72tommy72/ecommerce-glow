import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { rateLimiter } from "../../middleware/security.middleware.js";
import { contactSchema } from "./contact.validation.js";
import { submitContact } from "./contact.controller.js";

const router = Router();

/**
 * POST /contact — public.
 * Throttled hard: an open mail relay is the first thing a bot will find.
 */
router.post(
    "/",
    rateLimiter({
        windowMs: 15 * 60_000,
        max: 5,
        message: "Too many messages sent — please try again later",
    }),
    isValid(contactSchema),
    submitContact
);

export default router;
