import cloudinary from "../../config/cloudinary.js";
import { env } from "../../config/env.js";
import type { StoredImage } from "../types.js";

/** Builds a namespaced cloudinary folder path. */
export const buildFolder = (...segments: string[]): string =>
    [env.cloudinary.rootFolder, ...segments].filter(Boolean).join("/");

/**
 * Uploads a file and returns a normalised `{ id, url }` shape,
 * which is exactly how images are stored inside the documents.
 */
export const uploadFile = async (
    filePath: string,
    options: Record<string, unknown> = {}
): Promise<StoredImage> => {
    const { secure_url, public_id } = await cloudinary.uploader.upload(filePath, options);
    return { id: public_id, url: secure_url };
};

export const uploadToFolder = (filePath: string, folder: string): Promise<StoredImage> =>
    uploadFile(filePath, { folder });

/** Overwrites an existing asset, keeping the same public id. */
export const replaceFile = (filePath: string, publicId: string): Promise<StoredImage> =>
    uploadFile(filePath, { public_id: publicId });

export const destroyFile = (publicId: string) => cloudinary.uploader.destroy(publicId);

export const destroyFiles = (publicIds: string[]) => cloudinary.api.delete_resources(publicIds);

export const destroyFolder = (folderPath: string) => cloudinary.api.delete_folder(folderPath);
