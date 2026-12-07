import type { Types } from "mongoose";

/** Every uploaded asset is stored in this normalised shape. */
export interface StoredImage {
    id: string;
    url: string;
}

/** Pagination envelope returned alongside every list endpoint. */
export interface PageMeta {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

export interface PaginationInput {
    page?: unknown;
    limit?: unknown;
}

/** A value that can be used where an ObjectId is expected. */
export type ObjectIdLike = Types.ObjectId | string;

/** Multer keeps uploads under `req.files` keyed by field name. */
export type UploadedFiles = Record<string, Express.Multer.File[]> | undefined;
