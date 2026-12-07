import { AppError } from "../../shared/appError.js";
import { type Gender, type UserRole } from "../../shared/constants.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { ObjectIdLike, PageMeta, PaginationInput } from "../../shared/types.js";
import {
    buildFolder,
    destroyFile,
    uploadToFolder,
} from "../../shared/services/cloudStorage.service.js";
import { hashPassword, isPasswordMatch } from "../../shared/services/password.service.js";
import { tokenRepository } from "../auth/token.repository.js";
import { DEFAULT_PROFILE_IMAGE, type UserDocument } from "./user.model.js";
import { userRepository, type UserStatistics } from "./user.repository.js";
import { permissionsFor } from "../../shared/permissions.js";

const CLOUD_FOLDER = "users";
const DEFAULT_PAGE_SIZE = 20;

const findActiveUser = async (userId: ObjectIdLike): Promise<UserDocument> => {
    const user = await userRepository.findById(userId);
    if (!user || user.isDeleted) throw AppError.notFound("User not found!");
    return user;
};

const getProfile = async (userId: ObjectIdLike): Promise<Record<string, unknown>> => {
    const user = await findActiveUser(userId);
    return user.toPublicObject();
};

export interface UpdateProfileInput {
    userId: ObjectIdLike;
    userName?: string;
    phone?: string;
    gender?: Gender;
}

const updateProfile = async ({
    userId,
    userName,
    phone,
    gender,
}: UpdateProfileInput): Promise<Record<string, unknown>> => {
    const user = await findActiveUser(userId);

    if (userName && userName !== user.userName) {
        if (await userRepository.existsByUserName(userName)) {
            throw AppError.conflict("userName already taken");
        }
        user.userName = userName;
    }

    if (phone !== undefined) user.phone = phone;
    if (gender !== undefined) user.gender = gender;

    await user.save();
    return user.toPublicObject();
};

export interface ChangePasswordInput {
    userId: ObjectIdLike;
    oldPassword: string;
    newPassword: string;
}

const changePassword = async ({
    userId,
    oldPassword,
    newPassword,
}: ChangePasswordInput): Promise<boolean> => {
    const user = await findActiveUser(userId);

    if (!user.password) {
        throw AppError.badRequest("this account signs in with a social provider");
    }

    if (!isPasswordMatch(oldPassword, user.password)) {
        throw AppError.badRequest("old password is incorrect");
    }

    user.password = hashPassword(newPassword);
    await user.save();

    // force a fresh login everywhere after a password change
    await tokenRepository.invalidateUserTokens(user._id);

    return true;
};

const updateProfileImage = async ({
    userId,
    file,
}: {
    userId: ObjectIdLike;
    file?: Express.Multer.File;
}): Promise<Record<string, unknown>> => {
    if (!file) throw AppError.badRequest("profile image is required");

    const user = await findActiveUser(userId);
    const previousImageId = user.profileImage?.id;

    user.profileImage = await uploadToFolder(file.path, buildFolder(CLOUD_FOLDER));
    await user.save();

    // never delete the shared default avatar
    if (previousImageId && previousImageId !== DEFAULT_PROFILE_IMAGE.id) {
        await destroyFile(previousImageId);
    }

    return user.toPublicObject();
};

/**
 * Soft delete: the document stays so past orders keep a valid reference,
 * but the account can no longer sign in.
 */
const deleteAccount = async (userId: ObjectIdLike): Promise<boolean> => {
    const user = await findActiveUser(userId);

    user.isDeleted = true;
    user.email = `deleted_${user._id.toString()}_${user.email}`;
    await user.save();

    await tokenRepository.invalidateUserTokens(user._id);

    return true;
};

/* --------------------------------- admin --------------------------------- */

export interface UserListResult {
    users: UserDocument[];
    meta: PageMeta & { statistics: UserStatistics };
}

const listUsers = async ({ page, limit }: PaginationInput): Promise<UserListResult> => {
    const pageSize = resolvePageSize(limit, DEFAULT_PAGE_SIZE);
    const currentPage = resolvePage(page);

    const [users, statistics] = await Promise.all([
        userRepository.listUsers({ skip: (currentPage - 1) * pageSize, limit: pageSize }),
        userRepository.statistics(),
    ]);

    return {
        users,
        meta: { ...buildPageMeta(currentPage, pageSize, statistics.total), statistics },
    };
};

const changeRole = async ({
    userId,
    role,
    currentUserId,
}: {
    userId: ObjectIdLike;
    role: UserRole;
    currentUserId: ObjectIdLike;
}): Promise<{ user: Record<string, unknown>; previousRole: UserRole }> => {
    if (userId.toString() === currentUserId.toString()) {
        throw AppError.badRequest("you cannot change your own role");
    }

    const user = await findActiveUser(userId);
    const previousRole = user.role;
    user.role = role;
    await user.save();

    // A demotion has to take effect now, not whenever the token expires.
    // Any change that removes permissions invalidates the sessions holding them.
    const losesPermissions = permissionsFor(previousRole).size > permissionsFor(role).size;
    if (losesPermissions) {
        await tokenRepository.invalidateUserTokens(user._id);
    }

    return { user: user.toPublicObject(), previousRole };
};

export const userService = {
    getProfile,
    updateProfile,
    changePassword,
    updateProfileImage,
    deleteAccount,
    listUsers,
    changeRole,
};
