import { Router } from "express";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { isValid } from "../../middleware/validation.middleware.js";
import { fileUpload } from "../../middleware/upload.middleware.js";
import {
    changePasswordSchema,
    changeRoleSchema,
    listUsersSchema,
    updateProfileSchema,
} from "./user.validation.js";
import {
    allUsers,
    changePassword,
    changeRole,
    deleteAccount,
    getProfile,
    updateProfile,
    updateProfileImage,
} from "./user.controller.js";

const router = Router();

/* -------------------------------- profile -------------------------------- */

/** GET /user/profile — the signed-in user. */
router.get("/profile", isAuthenticated, getProfile);

/** PATCH /user/profile — update name / phone / gender. */
router.patch("/profile", isAuthenticated, isValid(updateProfileSchema), updateProfile);

/** PATCH /user/password — requires the old password, logs out every session. */
router.patch("/password", isAuthenticated, isValid(changePasswordSchema), changePassword);

/** PATCH /user/profile-image — multipart field: profileImage. */
router.patch(
    "/profile-image",
    isAuthenticated,
    fileUpload().single("profileImage"),
    updateProfileImage
);

/** DELETE /user/profile — soft delete of the account. */
router.delete("/profile", isAuthenticated, deleteAccount);

/* --------------------------------- admin --------------------------------- */

/** GET /user — paginated list of users. */
router.get(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.USER_READ),
    isValid(listUsersSchema),
    allUsers
);

/** PATCH /user/:userId/role — promote or demote a user. */
router.patch(
    "/:userId/role",
    isAuthenticated,
    requirePermission(PERMISSIONS.ROLE_ASSIGN),
    isValid(changeRoleSchema),
    changeRole
);

export default router;
