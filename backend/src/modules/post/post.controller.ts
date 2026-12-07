import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { postService } from "./post.service.js";
import { PERMISSIONS, roleHas } from "../../shared/permissions.js";

export const createPost = asyncHandler(async (req, res) => {
    const post = await postService.createPost({
        title: req.body.title,
        excerpt: req.body.excerpt,
        content: req.body.content,
        status: req.body.status,
        file: req.file,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({ success: true, data: post });
});

export const updatePost = asyncHandler(async (req, res) => {
    const post = await postService.updatePost({
        postId: req.params.postId,
        title: req.body.title,
        excerpt: req.body.excerpt,
        content: req.body.content,
        status: req.body.status,
        file: req.file,
        userId: requireUser(req)._id,
    });

    return res.status(200).json({ success: true, data: post });
});

export const deletePost = asyncHandler(async (req, res) => {
    await postService.deletePost(req.params.postId);

    return res.status(200).json({ success: true, message: "post deleted successfully" });
});

export const allPosts = asyncHandler(async (req, res) => {
    const { posts, meta } = await postService.listPublished({
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: posts, meta });
});

export const allPostsAdmin = asyncHandler(async (req, res) => {
    const { posts, meta } = await postService.listAll({
        page: req.query.page,
        limit: req.query.limit,
    });

    return res.status(200).json({ success: true, data: posts, meta });
});

export const postBySlug = asyncHandler(async (req, res) => {
    // `isAuthenticated` never runs on this route, so a draft is only visible
    // when the request happens to carry an admin session.
    const post = await postService.getBySlug(
        req.params.slug,
        req.user ? roleHas(req.user.role, PERMISSIONS.CONTENT_WRITE) : false
    );

    return res.status(200).json({ success: true, data: post });
});
