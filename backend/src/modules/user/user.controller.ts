import { asyncHandler } from "../../shared/asyncHandler.js";
import { requireUser } from "../../shared/requireUser.js";
import { userService } from "./user.service.js";
import { auditService } from "../audit/audit.service.js";

export const getProfile = asyncHandler(async (req, res) => {
    const user = await userService.getProfile(requireUser(req)._id);

    return res.status(200).json({ success: true, data: user });
});

export const updateProfile = asyncHandler(async (req, res) => {
    const user = await userService.updateProfile({
        userId: requireUser(req)._id,
        userName: req.body.userName,
        phone: req.body.phone,
        gender: req.body.gender,
    });

    return res.status(200).json({ success: true, data: user });
});

export const changePassword = asyncHandler(async (req, res) => {
    await userService.changePassword({
        userId: requireUser(req)._id,
        oldPassword: req.body.oldPassword,
        newPassword: req.body.newPassword,
    });

    return res.status(200).json({
        success: true,
        message: "password updated, please login again",
    });
});

export const updateProfileImage = asyncHandler(async (req, res) => {
    const user = await userService.updateProfileImage({
        userId: requireUser(req)._id,
        file: req.file,
    });

    return res.status(200).json({ success: true, data: user });
});

export const deleteAccount = asyncHandler(async (req, res) => {
    await userService.deleteAccount(requireUser(req)._id);

    return res.status(200).json({ success: true, message: "account deleted" });
});

export const allUsers = asyncHandler(async (req, res) => {
    const { users, meta } = await userService.listUsers({
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: users, meta });
});

export const changeRole = asyncHandler(async (req, res) => {
    const { user, previousRole } = await userService.changeRole({
        userId: req.params.userId as string,
        role: req.body.role,
        currentUserId: requireUser(req)._id,
    });

    await auditService.record({
        action: "user.role.changed",
        resourceType: "user",
        resourceId: req.params.userId,
        before: { role: previousRole },
        after: { role: req.body.role },
        req,
    });

    return res.status(200).json({ success: true, data: user });
});
