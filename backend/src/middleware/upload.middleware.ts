import multer, { diskStorage, type Multer } from "multer";
import { AppError } from "../shared/appError.js";

export const ALLOWED_MIME_TYPES = {
    image: ["image/png", "image/jpg", "image/jpeg", "image/gif", "image/webp"],
    file: ["application/pdf"],
    video: ["video/mp4", "video/mpeg"],
} as const;

/** 5 MB covers product photography; anything larger is a mistake or an attack. */
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Multer factory used by every route that accepts uploads.
 *
 * The allowlist now **defaults to images** rather than to "anything". Every
 * caller in this codebase invokes `fileUpload()` with no arguments, which
 * previously meant no filter at all: an `.html` or a script-bearing `.svg`
 * would be accepted, uploaded, and then served from a domain the browser
 * trusts. Callers that genuinely need another type pass it explicitly.
 *
 * Note the limitation: `file.mimetype` is what the client claimed, not what
 * the bytes are. It stops the accidental and the lazy, not a determined
 * attacker — content sniffing belongs at the storage layer.
 */
export const fileUpload = (
    allowedMimeTypes: readonly string[] = ALLOWED_MIME_TYPES.image,
    maxBytes: number = DEFAULT_MAX_BYTES
): Multer => {
    const fileFilter: multer.Options["fileFilter"] = (req, file, callback) => {
        if (allowedMimeTypes.includes(file.mimetype)) return callback(null, true);

        return callback(
            new AppError(`unsupported file type: ${file.mimetype}`, 400)
        );
    };

    return multer({
        storage: diskStorage({}),
        fileFilter,
        // Without limits multer will happily buffer a multi-gigabyte upload.
        limits: { fileSize: maxBytes, files: 10, fields: 30 },
    });
};
