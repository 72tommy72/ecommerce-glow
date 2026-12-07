import crypto from "crypto";
import randomstring from "randomstring";
import { AppError } from "../../shared/appError.js";
import { env } from "../../config/env.js";
import { USER_STATUS } from "../../shared/constants.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { hashPassword, isPasswordMatch } from "../../shared/services/password.service.js";
import { signToken } from "../../shared/services/jwt.service.js";
import { sendEmail } from "../../shared/services/email.service.js";
import {
    buildActivationEmail,
    buildForgetPasswordEmail,
} from "../../shared/templates/email.templates.js";
import { userRepository } from "../user/user.repository.js";
import type { UserDocument } from "../user/user.model.js";
import { tokenRepository } from "./token.repository.js";

const ACTIVATION_CODE_BYTES = 64;
const FORGET_CODE_LENGTH = 5;

const generateActivationCode = (): string =>
    crypto.randomBytes(ACTIVATION_CODE_BYTES).toString("hex");

const buildActivationLink = (activationCode: string): string =>
    `${env.baseUrl}/auth/confirmEmail/${activationCode}`;

/**
 * Sends the activation link and reports whether it went out.
 *
 * This deliberately does not throw. The account row is written before the mail
 * is attempted, so throwing here answered a completed sign-up with a 500 and
 * left an unconfirmed account behind that the caller had no way to know about.
 * Outside production the link is printed instead, so a local install works
 * without SMTP credentials.
 */
const sendActivationEmail = async (email: string, activationCode: string): Promise<boolean> => {
    const link = buildActivationLink(activationCode);

    const isEmailSent = await sendEmail({
        to: email,
        subject: "Confirmation Email",
        html: buildActivationEmail(link),
    });

    if (!isEmailSent) {
        console.warn(`⚠️  Activation e-mail for ${email} was not delivered`);

        if (!env.isProduction) {
            console.warn(`   open this to activate the account: ${link}`);
        }
    }

    return isEmailSent;
};

export interface RegisterInput {
    userName: string;
    email: string;
    password: string;
}

export interface RegisterResult {
    confirmationResent: boolean;
    /** False when the mailbox is unreachable — the account still exists. */
    emailSent: boolean;
    user?: Record<string, unknown>;
}

/**
 * Registers a new account, or re-sends the activation email when the account
 * already exists but was never confirmed.
 */
const register = async ({ userName, email, password }: RegisterInput): Promise<RegisterResult> => {
    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
        if (existingUser.isConfirmed) {
            throw AppError.badRequest("User already exists");
        }

        existingUser.activationCode = generateActivationCode();
        await existingUser.save();
        const resent = await sendActivationEmail(email, existingUser.activationCode);

        return { confirmationResent: true, emailSent: resent };
    }

    const activationCode = generateActivationCode();
    const user = await userRepository.create({
        userName,
        email,
        password: hashPassword(password),
        activationCode,
    });

    const emailSent = await sendActivationEmail(email, activationCode);

    return {
        confirmationResent: false,
        emailSent,
        user: (user as UserDocument).toPublicObject(),
    };
};

const activateAccount = async (activationCode: string): Promise<UserDocument> => {
    const user = await userRepository.confirmByActivationCode(activationCode);
    if (!user) throw AppError.notFound("User not found!");
    return user as UserDocument;
};

export interface LoginInput {
    email: string;
    password: string;
    userAgent?: string;
}

/**
 * Issues a fresh activation link.
 *
 * Always resolves, whether or not the address exists — the caller must not be
 * able to use this to discover which e-mails are registered.
 */
const resendActivation = async (email: string): Promise<void> => {
    const user = await userRepository.findByEmail(email);
    if (!user || user.isConfirmed) return;

    user.activationCode = generateActivationCode();
    await user.save();

    await sendActivationEmail(email, user.activationCode);
};

const login = async ({ email, password, userAgent }: LoginInput): Promise<string> => {
    const user = await userRepository.findByEmail(email);
    if (!user) throw AppError.notFound("User not found!");

    if (!user.isConfirmed) {
        throw AppError.forbidden("Please activate your account!");
    }

    if (!user.password) {
        throw AppError.badRequest("this account signs in with a social provider");
    }

    if (!isPasswordMatch(password, user.password)) {
        throw AppError.notFound("sorry password incorrect ");
    }

    const token = signToken({ id: user._id.toString(), email: user.email });

    await tokenRepository.create({ token, user: user._id, agent: userAgent });

    user.status = USER_STATUS.ONLINE;
    await user.save();

    return token;
};

const sendForgetPasswordCode = async (email: string): Promise<boolean> => {
    const user = await userRepository.findByEmail(email);
    if (!user) throw AppError.notFound("User not found!");

    user.forgetCode = randomstring.generate({
        length: FORGET_CODE_LENGTH,
        charset: "numeric",
    });
    await user.save();

    const isEmailSent = await sendEmail({
        to: user.email,
        subject: "reset password",
        html: buildForgetPasswordEmail(user.forgetCode),
    });

    if (!isEmailSent) throw AppError.internal("something went wrong");

    return true;
};

export interface ResetPasswordInput {
    email: string;
    forgetCode: string;
    password: string;
}

const resetPassword = async ({
    email,
    forgetCode,
    password,
}: ResetPasswordInput): Promise<boolean> => {
    const user = await userRepository.findByEmail(email);
    if (!user || user.forgetCode !== forgetCode) {
        throw AppError.badRequest("invalid code!");
    }

    user.password = hashPassword(password);
    user.forgetCode = undefined;
    await user.save();

    // every token issued before the reset must stop working
    await tokenRepository.invalidateUserTokens(user._id);

    return true;
};

/** Invalidates the token used by the current request. */
const logout = async ({
    token,
    userId,
}: {
    token?: string;
    userId: ObjectIdLike;
}): Promise<boolean> => {
    if (token) await tokenRepository.invalidateToken(token);
    await userRepository.updateById(userId, { status: USER_STATUS.OFFLINE });
    return true;
};

/** Invalidates every active session of the user. */
const logoutFromAllDevices = async (userId: ObjectIdLike): Promise<boolean> => {
    await tokenRepository.invalidateUserTokens(userId);
    await userRepository.updateById(userId, { status: USER_STATUS.OFFLINE });
    return true;
};

/** Current signed-in user, safe to expose to the client. */
const getProfile = async (userId: ObjectIdLike): Promise<Record<string, unknown>> => {
    const user = await userRepository.findById(userId);
    if (!user) throw AppError.notFound("User not found!");
    return user.toPublicObject();
};

export const authService = {
    resendActivation,
    register,
    getProfile,
    logout,
    logoutFromAllDevices,
    activateAccount,
    login,
    sendForgetPasswordCode,
    resetPassword,
};
