import { AppError } from "../../shared/appError.js";
import { USER_STATUS, type AuthProvider } from "../../shared/constants.js";
import { signToken } from "../../shared/services/jwt.service.js";
import { userRepository } from "../user/user.repository.js";
import type { UserDocument } from "../user/user.model.js";
import { tokenRepository } from "./token.repository.js";

/** The subset of a passport profile this app relies on. */
export interface ProviderProfile {
    id?: string;
    displayName?: string;
    username?: string;
    emails?: { value: string }[];
    photos?: { value: string }[];
}

/** Turns a display name into a unique, schema-valid userName. */
const generateUniqueUserName = async (seed?: string): Promise<string> => {
    const base = String(seed ?? "user")
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 24)
        .padEnd(3, "0");

    let candidate = base;
    let attempts = 0;

    while (await userRepository.existsByUserName(candidate)) {
        attempts += 1;
        candidate = `${base.slice(0, 24)}${Math.floor(1000 + Math.random() * 9000)}`;
        if (attempts > 5) break;
    }

    return candidate;
};

const extractProfile = (profile: ProviderProfile) => ({
    providerId: profile.id,
    email: profile.emails?.[0]?.value?.toLowerCase(),
    displayName: profile.displayName ?? profile.username,
    photo: profile.photos?.[0]?.value,
});

/**
 * Links the social account to an existing user (matched by e-mail),
 * or creates a brand new confirmed account.
 */
const findOrCreateUser = async ({
    provider,
    profile,
}: {
    provider: AuthProvider;
    profile: ProviderProfile;
}): Promise<UserDocument> => {
    const { providerId, email, displayName, photo } = extractProfile(profile);

    if (!providerId) throw AppError.badRequest("invalid provider profile");

    const linkedUser = await userRepository.findByProvider(provider, providerId);
    if (linkedUser) return linkedUser;

    if (email) {
        const existingUser = await userRepository.findByEmail(email);
        if (existingUser) {
            existingUser.providers.push({ name: provider, id: providerId });
            // owning the mailbox at the provider proves the address
            existingUser.isConfirmed = true;
            await existingUser.save();
            return existingUser;
        }
    }

    return userRepository.create({
        userName: await generateUniqueUserName(displayName ?? email),
        // some providers (X) do not expose an e-mail without elevated access
        email: email ?? `${provider}_${providerId}@social.local`,
        isConfirmed: true,
        providers: [{ name: provider, id: providerId }],
        ...(photo ? { profileImage: { url: photo, id: `${provider}_${providerId}` } } : {}),
    }) as Promise<UserDocument>;
};

/** Issues the same JWT used by the local login flow. */
const issueSession = async ({
    user,
    userAgent,
}: {
    user: UserDocument;
    userAgent?: string;
}): Promise<string> => {
    const token = signToken({ id: user._id.toString(), email: user.email });

    await tokenRepository.create({ token, user: user._id, agent: userAgent });

    user.status = USER_STATUS.ONLINE;
    await user.save();

    return token;
};

const authenticateWithProvider = async ({
    provider,
    profile,
    userAgent,
}: {
    provider: AuthProvider;
    profile: ProviderProfile;
    userAgent?: string;
}): Promise<{ user: UserDocument; token: string }> => {
    const user = await findOrCreateUser({ provider, profile });

    if (user.isDeleted) throw AppError.forbidden("this account has been deleted");

    const token = await issueSession({ user, userAgent });

    return { user, token };
};

export const oauthService = { authenticateWithProvider };
