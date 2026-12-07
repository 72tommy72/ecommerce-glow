import { env } from "./env.js";
import { AUTH_PROVIDERS, type AuthProvider } from "../shared/constants.js";

/**
 * Passport is loaded dynamically on purpose: the server must keep booting
 * even when the OAuth packages are not installed yet, or when a provider
 * has no credentials configured.
 *
 * Required only if you enable social login:
 *   npm i passport passport-google-oauth20 passport-facebook passport-twitter
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type PassportInstance = any;

let passportInstance: PassportInstance | null = null;
let initialised = false;
const enabledProviders = new Set<AuthProvider>();

const safeImport = async (moduleName: string): Promise<any | null> => {
    try {
        return await import(/* @vite-ignore */ moduleName);
    } catch {
        console.warn(`⚠️  OAuth: "${moduleName}" is not installed — provider skipped`);
        return null;
    }
};

/** Passport hands the raw profile over; user persistence happens in the service. */
const passThroughVerify = (...args: any[]): void => {
    const done = args[args.length - 1];
    const profile = args[args.length - 2];
    done(null, profile);
};

const buildCallbackUrl = (provider: AuthProvider): string =>
    `${env.baseUrl}/auth/${provider}/callback`;

/**
 * In-memory store for the OAuth 1.0a request tokens used by X (Twitter).
 * It avoids pulling `express-session` in just for the handshake.
 * Swap for Redis if you run more than one instance.
 */
const createRequestTokenStore = () => {
    const tokens = new Map<string, { tokenSecret: string; state: unknown; expiresAt: number }>();
    const TTL = 10 * 60 * 1000;
    const MAX_ENTRIES = 10_000;

    /**
     * Entries were only removed when the handshake completed. A visitor who
     * starts a login and closes the tab — which is most of them — left a row
     * behind for the lifetime of the process. Expired ones are now swept, and
     * the map is capped so a flood cannot exhaust memory either.
     */
    const sweep = (): void => {
        const now = Date.now();
        for (const [key, entry] of tokens) {
            if (entry.expiresAt < now) tokens.delete(key);
        }

        if (tokens.size > MAX_ENTRIES) {
            const excess = tokens.size - MAX_ENTRIES;
            let removed = 0;
            for (const key of tokens.keys()) {
                if (removed++ >= excess) break;
                tokens.delete(key);
            }
        }
    };

    const sweeper = setInterval(sweep, 5 * 60 * 1000);
    sweeper.unref();

    return {
        get(req: unknown, token: string, callback: (...args: any[]) => void) {
            const entry = tokens.get(token);
            if (!entry || entry.expiresAt < Date.now()) {
                tokens.delete(token);
                return callback(new Error("Failed to find request token in session"));
            }
            tokens.delete(token);
            return callback(null, entry.tokenSecret, entry.state);
        },
        set(
            req: unknown,
            token: string,
            tokenSecret: string,
            state: unknown,
            callback: (...args: any[]) => void
        ) {
            if (tokens.size >= MAX_ENTRIES) sweep();
            tokens.set(token, { tokenSecret, state, expiresAt: Date.now() + TTL });
            return callback(null);
        },
        destroy(req: unknown, token: string, callback: (...args: any[]) => void) {
            tokens.delete(token);
            return callback(null);
        },
    };
};

const registerGoogle = async (passport: PassportInstance): Promise<void> => {
    const { clientId, clientSecret } = env.oauth.google;
    if (!clientId || !clientSecret) return;

    const strategyModule = await safeImport("passport-google-oauth20");
    if (!strategyModule) return;

    passport.use(
        new strategyModule.Strategy(
            {
                clientID: clientId,
                clientSecret,
                callbackURL: buildCallbackUrl(AUTH_PROVIDERS.GOOGLE),
                scope: ["profile", "email"],
            },
            passThroughVerify
        )
    );

    enabledProviders.add(AUTH_PROVIDERS.GOOGLE);
};

const registerFacebook = async (passport: PassportInstance): Promise<void> => {
    const { clientId, clientSecret } = env.oauth.facebook;
    if (!clientId || !clientSecret) return;

    const strategyModule = await safeImport("passport-facebook");
    if (!strategyModule) return;

    passport.use(
        new strategyModule.Strategy(
            {
                clientID: clientId,
                clientSecret,
                callbackURL: buildCallbackUrl(AUTH_PROVIDERS.FACEBOOK),
                profileFields: ["id", "displayName", "emails", "photos"],
            },
            passThroughVerify
        )
    );

    enabledProviders.add(AUTH_PROVIDERS.FACEBOOK);
};

const registerTwitter = async (passport: PassportInstance): Promise<void> => {
    const { consumerKey, consumerSecret } = env.oauth.twitter;
    if (!consumerKey || !consumerSecret) return;

    const strategyModule = await safeImport("passport-twitter");
    if (!strategyModule) return;

    passport.use(
        new strategyModule.Strategy(
            {
                consumerKey,
                consumerSecret,
                callbackURL: buildCallbackUrl(AUTH_PROVIDERS.TWITTER),
                includeEmail: true,
                requestTokenStore: createRequestTokenStore(),
            },
            passThroughVerify
        )
    );

    enabledProviders.add(AUTH_PROVIDERS.TWITTER);
};

/** Idempotent — safe to call from every entry point. */
export const initPassport = async (): Promise<PassportInstance | null> => {
    if (initialised) return passportInstance;
    initialised = true;

    const hasAnyCredentials =
        env.oauth.google.clientId || env.oauth.facebook.clientId || env.oauth.twitter.consumerKey;

    if (!hasAnyCredentials) return null;

    const passportModule = await safeImport("passport");
    if (!passportModule) return null;

    passportInstance = passportModule.default ?? passportModule;

    await registerGoogle(passportInstance);
    await registerFacebook(passportInstance);
    await registerTwitter(passportInstance);

    if (enabledProviders.size) {
        console.log(`✅ OAuth providers enabled: ${[...enabledProviders].join(", ")}`);
    }

    return passportInstance;
};

export const getPassport = (): PassportInstance | null => passportInstance;

export const getEnabledProviders = (): AuthProvider[] => [...enabledProviders];
/* eslint-enable @typescript-eslint/no-explicit-any */
