import { Router } from "express";
import { isValid } from "../../middleware/validation.middleware.js";
import { isAuthenticated } from "../../middleware/authentication.middleware.js";
import { requirePermission } from "../../middleware/permission.middleware.js";
import { PERMISSIONS } from "../../shared/permissions.js";
import { fileUpload } from "../../middleware/upload.middleware.js";
import {
    createPostSchema,
    deletePostSchema,
    listPostsSchema,
    postBySlugSchema,
    updatePostSchema,
} from "./post.validation.js";
import {
    allPosts,
    allPostsAdmin,
    createPost,
    deletePost,
    postBySlug,
    updatePost,
} from "./post.controller.js";

const router = Router();

/** GET /post — public index, published only. */
router.get("/", isValid(listPostsSchema), allPosts);

/**
 * GET /post/all — admin index including drafts.
 * Declared before "/:slug" so the literal path is not swallowed by the param.
 */
router.get(
    "/all",
    isAuthenticated,
    requirePermission(PERMISSIONS.CONTENT_WRITE),
    isValid(listPostsSchema),
    allPostsAdmin
);

/** POST /post — admin only, multipart field: coverImage. */
router.post(
    "/",
    isAuthenticated,
    requirePermission(PERMISSIONS.CONTENT_WRITE),
    fileUpload().single("coverImage"),
    isValid(createPostSchema),
    createPost
);

/** PATCH /post/:postId — admin only. */
router.patch(
    "/:postId",
    isAuthenticated,
    requirePermission(PERMISSIONS.CONTENT_WRITE),
    fileUpload().single("coverImage"),
    isValid(updatePostSchema),
    updatePost
);

/** DELETE /post/:postId — admin only. */
router.delete(
    "/:postId",
    isAuthenticated,
    requirePermission(PERMISSIONS.CONTENT_WRITE),
    isValid(deletePostSchema),
    deletePost
);

/** GET /post/:slug — public. */
router.get("/:slug", isValid(postBySlugSchema), postBySlug);

export default router;
