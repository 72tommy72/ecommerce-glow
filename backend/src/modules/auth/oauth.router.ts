import { Router } from "express";
import { getEnabledProviders, getPassport } from "../../config/passport.js";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/appError.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AUTH_PROVIDERS, type AuthProvider } from "../../shared/constants.js";
import { oauthService, type ProviderProfile } from "./oauth.service.js";

const SCOPES: Partial<Record<AuthProvider, string[]>> = {
    [AUTH_PROVIDERS.GOOGLE]: ["profile", "email"],
    [AUTH_PROVIDERS.FACEBOOK]: ["email"],
};

/** Sends the browser back to the front-end carrying the freshly issued JWT. */
const buildRedirectUrl = (token: string): string => {
    const target = env.oauth.successRedirectUrl ?? `${env.frontendUrl}/auth/callback`;
    const separator = target.includes("?") ? "&" : "?";
    return `${target}${separator}token=${encodeURIComponent(token)}`;
};

const handleCallback = (provider: AuthProvider) =>
    asyncHandler(async (req, res) => {
        const { token } = await oauthService.authenticateWithProvider({
            provider,
            // passport puts the raw profile on req.user for the pass-through verify
            profile: req.user as unknown as ProviderProfile,
            userAgent: req.headers["user-agent"],
        });

        return res.redirect(buildRedirectUrl(token));
    });

/**
 * Built at mount time, after `initPassport()` has run, so only the
 * providers that are actually configured get a route.
 */
export const buildOAuthRouter = (): Router => {
    const router = Router();
    const passport = getPassport();
    const providers = getEnabledProviders();

    if (!passport || !providers.length) {
        Object.values(AUTH_PROVIDERS)
            .filter((provider) => provider !== AUTH_PROVIDERS.LOCAL)
            .forEach((provider) => {
                router.get(`/${provider}`, (req, res, next) => {
                    next(new AppError("social login is not configured on this server", 501));
                });
            });

        return router;
    }

    router.use(passport.initialize());

    providers.forEach((provider) => {
        const scope = SCOPES[provider];

        /** GET /auth/:provider — starts the consent flow. */
        router.get(
            `/${provider}`,
            passport.authenticate(provider, {
                session: false,
                ...(scope ? { scope } : {}),
            })
        );

        /** GET /auth/:provider/callback — provider redirects the user back here. */
        router.get(
            `/${provider}/callback`,
            passport.authenticate(provider, {
                session: false,
                failureRedirect: `${env.frontendUrl}/auth/callback?error=oauth_failed`,
            }),
            handleCallback(provider)
        );
    });

    return router;
};
