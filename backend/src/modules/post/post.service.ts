import slugify from "slugify";
import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike, PageMeta } from "../../shared/types.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import {
    buildFolder,
    destroyFile,
    uploadToFolder,
} from "../../shared/services/cloudStorage.service.js";
import { postRepository } from "./post.repository.js";
import { POST_STATUS, type PostDocument, type PostStatus } from "./post.model.js";

const CLOUD_FOLDER = "Post";
const DEFAULT_PAGE_SIZE = 9;
const EXCERPT_LENGTH = 180;

/** Slugs must stay unique; collisions get a short numeric suffix. */
const buildUniqueSlug = async (title: string, ignoreId?: ObjectIdLike): Promise<string> => {
    const base = slugify(title, { lower: true, strict: true });

    for (let attempt = 0; attempt < 50; attempt += 1) {
        const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
        const existing = await postRepository.findOne({ slug: candidate });

        if (!existing || String(existing._id) === String(ignoreId)) return candidate;
    }

    return `${base}-${Date.now()}`;
};

/** Falls back to the opening of the body when no summary is supplied. */
const deriveExcerpt = (excerpt: string | undefined, content: string): string => {
    if (excerpt?.trim()) return excerpt.trim();

    const plain = content.replace(/\s+/g, " ").trim();
    return plain.length > EXCERPT_LENGTH ? `${plain.slice(0, EXCERPT_LENGTH).trimEnd()}…` : plain;
};

export interface CreatePostInput {
    title: string;
    excerpt?: string;
    content: string;
    status?: PostStatus;
    file?: Express.Multer.File;
    userId: ObjectIdLike;
}

const createPost = async ({
    title,
    excerpt,
    content,
    status,
    file,
    userId,
}: CreatePostInput): Promise<PostDocument> => {
    const coverImage = file
        ? await uploadToFolder(file.path, buildFolder(CLOUD_FOLDER))
        : undefined;

    const resolvedStatus = status ?? POST_STATUS.DRAFT;

    return postRepository.create({
        title,
        slug: await buildUniqueSlug(title),
        excerpt: deriveExcerpt(excerpt, content),
        content,
        status: resolvedStatus,
        ...(resolvedStatus === POST_STATUS.PUBLISHED ? { publishedAt: new Date() } : {}),
        ...(coverImage ? { coverImage } : {}),
        createdBy: userId as never,
        updatedBy: userId as never,
    }) as Promise<PostDocument>;
};

export interface UpdatePostInput {
    postId: ObjectIdLike;
    title?: string;
    excerpt?: string;
    content?: string;
    status?: PostStatus;
    file?: Express.Multer.File;
    userId: ObjectIdLike;
}

const updatePost = async ({
    postId,
    title,
    excerpt,
    content,
    status,
    file,
    userId,
}: UpdatePostInput): Promise<PostDocument> => {
    const post = await postRepository.findById(postId);
    if (!post) throw AppError.notFound("Post not found");

    if (title && title !== post.title) {
        post.title = title;
        post.slug = await buildUniqueSlug(title, post._id);
    }

    if (content) post.content = content;
    if (excerpt !== undefined) post.excerpt = deriveExcerpt(excerpt, content ?? post.content);

    if (status && status !== post.status) {
        post.status = status;
        // Stamp the publish date once, so re-publishing keeps the original date
        if (status === POST_STATUS.PUBLISHED && !post.publishedAt) post.publishedAt = new Date();
    }

    if (file) {
        const previousImageId = post.coverImage?.id;
        post.coverImage = await uploadToFolder(file.path, buildFolder(CLOUD_FOLDER));
        if (previousImageId) await destroyFile(previousImageId);
    }

    post.updatedBy = userId as never;
    await post.save();

    return post;
};

const deletePost = async (postId: ObjectIdLike): Promise<boolean> => {
    const post = await postRepository.findByIdAndDelete(postId);
    if (!post) throw AppError.notFound("Post not found");

    if (post.coverImage?.id) await destroyFile(post.coverImage.id);

    return true;
};

export interface ListPostsResult {
    posts: PostDocument[];
    meta: PageMeta;
}

/** Public index. Drafts never appear here. */
const listPublished = async ({ page, limit }: { page?: unknown; limit?: unknown } = {}): Promise<
    ListPostsResult
> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, DEFAULT_PAGE_SIZE);

    const [posts, total] = await Promise.all([
        postRepository.findPublished({ skip: (currentPage - 1) * pageSize, limit: pageSize }),
        postRepository.countDocuments({ status: POST_STATUS.PUBLISHED }),
    ]);

    return { posts: posts as PostDocument[], meta: buildPageMeta(currentPage, pageSize, total) };
};

/** Admin index, drafts included. */
const listAll = async ({ page, limit }: { page?: unknown; limit?: unknown } = {}): Promise<
    ListPostsResult
> => {
    const currentPage = resolvePage(page);
    const pageSize = resolvePageSize(limit, 20);

    const [posts, total] = await Promise.all([
        postRepository.findAllDetailed({ skip: (currentPage - 1) * pageSize, limit: pageSize }),
        postRepository.countDocuments(),
    ]);

    return { posts: posts as PostDocument[], meta: buildPageMeta(currentPage, pageSize, total) };
};

/** A draft is readable by its author or an admin, never by the public. */
const getBySlug = async (slug: string, isAdmin = false): Promise<PostDocument> => {
    const post = await postRepository.findBySlug(slug);
    if (!post) throw AppError.notFound("Post not found");

    if (post.status !== POST_STATUS.PUBLISHED && !isAdmin) {
        throw AppError.notFound("Post not found");
    }

    return post as PostDocument;
};

export const postService = { createPost, updatePost, deletePost, listPublished, listAll, getBySlug };
