import { nanoid } from "nanoid";
import type { FilterQuery } from "mongoose";
import { AppError } from "../../shared/appError.js";
import { buildPageMeta, resolvePage, resolvePageSize } from "../../shared/pagination.js";
import { env } from "../../config/env.js";
import type { ObjectIdLike, PageMeta, UploadedFiles } from "../../shared/types.js";
import {
    buildFolder,
    destroyFile,
    destroyFiles,
    destroyFolder,
    uploadToFolder,
} from "../../shared/services/cloudStorage.service.js";
import { categoryRepository } from "../category/category.repository.js";
import { reviewRepository } from "../review/review.repository.js";
import { productRepository } from "./product.repository.js";
import type { IProduct, ProductDocument } from "./product.model.js";

const CLOUD_FOLDER = "Products";

/** Both field names are accepted for the secondary images. */
const extractSubImages = (files: UploadedFiles): Express.Multer.File[] =>
    files?.subImages ?? files?.subdefaultImage ?? [];

/** Fields an admin is allowed to change after creation. */
const UPDATABLE_FIELDS = [
    "name",
    "description",
    "price",
    "discount",
    "availableItems",
    "category",
    "subCategory",
    "brand",
] as const;

export interface CatalogFilters extends Record<string, unknown> {
    keyword?: string;
    minPrice?: string | number;
    maxPrice?: string | number;
    minRating?: string | number;
    page?: unknown;
    limit?: unknown;
    fields?: unknown;
    sort?: unknown;
}

/** "a,b,c" becomes { $in: [a, b, c] } so the sidebar can multi-select. */
const toListFilter = (value: unknown): unknown => {
    const ids = String(value)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

    return ids.length > 1 ? { $in: ids } : ids[0];
};

/**
 * Turns the raw query string into a mongo filter.
 * Unknown keys are dropped later by `strictQuery`.
 */
const buildFilter = ({
    keyword,
    minPrice,
    maxPrice,
    minRating,
    ...rest
}: CatalogFilters): FilterQuery<IProduct> => {
    const filter: Record<string, unknown> = { ...rest };

    (["category", "subCategory", "brand"] as const).forEach((field) => {
        if (filter[field]) filter[field] = toListFilter(filter[field]);
    });

    if (keyword) {
        filter.$or = [
            { name: { $regex: keyword, $options: "i" } },
            { description: { $regex: keyword, $options: "i" } },
        ];
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
        const price: Record<string, number> = {};
        if (minPrice !== undefined) price.$gte = Number(minPrice);
        if (maxPrice !== undefined) price.$lte = Number(maxPrice);
        filter.price = price;
    }

    if (minRating !== undefined) {
        filter.averageRating = { $gte: Number(minRating) };
    }

    return filter as FilterQuery<IProduct>;
};

export interface CreateProductInput {
    body: Record<string, unknown>;
    files: UploadedFiles;
    userId: ObjectIdLike;
}

const createProduct = async ({
    body,
    files,
    userId,
}: CreateProductInput): Promise<ProductDocument> => {
    const defaultImageFile = files?.defaultImage?.[0];
    if (!defaultImageFile) {
        throw AppError.badRequest("product Images is required");
    }

    const cloudFolder = nanoid();
    const folder = buildFolder(CLOUD_FOLDER, cloudFolder);

    const images = [];
    for (const file of extractSubImages(files)) {
        images.push(await uploadToFolder(file.path, folder));
    }

    const defaultImage = await uploadToFolder(defaultImageFile.path, folder);

    return productRepository.create({
        ...body,
        cloudFolder,
        createdBy: userId,
        images,
        defaultImage,
    }) as Promise<ProductDocument>;
};

export interface UpdateProductInput {
    productId: ObjectIdLike;
    userId: ObjectIdLike;
    body: Record<string, unknown>;
    files: UploadedFiles;
}

const updateProduct = async ({
    productId,
    userId,
    body,
    files,
}: UpdateProductInput): Promise<ProductDocument> => {
    const product = await productRepository.findById(productId);
    if (!product) throw AppError.notFound("product is not found");

    if (userId.toString() !== product.createdBy.toString()) {
        throw AppError.forbidden("not authorized");
    }

    UPDATABLE_FIELDS.forEach((field) => {
        if (body?.[field] !== undefined) {
            (product as unknown as Record<string, unknown>)[field] = body[field];
        }
    });

    if (!product.cloudFolder) product.cloudFolder = nanoid();
    const folder = buildFolder(CLOUD_FOLDER, product.cloudFolder);

    const defaultImageFile = files?.defaultImage?.[0];
    if (defaultImageFile) {
        const previousId = product.defaultImage?.id;
        product.defaultImage = await uploadToFolder(defaultImageFile.path, folder);
        if (previousId) await destroyFile(previousId);
    }

    const subImageFiles = extractSubImages(files);
    if (subImageFiles.length) {
        const previousIds = (product.images ?? []).map((image) => image.id);

        const uploaded = [];
        for (const file of subImageFiles) {
            uploaded.push(await uploadToFolder(file.path, folder));
        }
        product.images = uploaded;

        if (previousIds.length) await destroyFiles(previousIds);
    }

    await product.save();
    return product;
};

const deleteProduct = async ({
    productId,
    userId,
}: {
    productId: ObjectIdLike;
    userId: ObjectIdLike;
}): Promise<boolean> => {
    const product = await productRepository.findById(productId);
    if (!product) throw AppError.badRequest("product is not found");

    if (userId.toString() !== product.createdBy.toString()) {
        throw AppError.badRequest("not authorized");
    }

    const imageIds = (product.images ?? []).map((image) => image.id);
    if (product.defaultImage?.id) imageIds.push(product.defaultImage.id);

    if (imageIds.length) await destroyFiles(imageIds);
    if (product.cloudFolder) {
        await destroyFolder(buildFolder(CLOUD_FOLDER, product.cloudFolder));
    }

    await productRepository.findByIdAndDelete(productId);
    // orphan reviews would keep pointing at a product that no longer exists
    await reviewRepository.deleteByProduct(productId);

    return true;
};

const listProductsByCategory = async (categoryId: ObjectIdLike) => {
    const category = await categoryRepository.findById(categoryId);
    if (!category) throw AppError.notFound("Category Not Found");

    return productRepository.findByCategory(categoryId);
};

export interface ProductListResult {
    products: ProductDocument[];
    meta: PageMeta;
}

/**
 * Paginated catalogue listing.
 * Supported query params: page, limit, fields, sort,
 * keyword, minPrice, maxPrice, minRating + any schema field.
 */
const listProducts = async ({
    page,
    limit,
    fields,
    sort,
    ...query
}: CatalogFilters = {}): Promise<ProductListResult> => {
    const filter = buildFilter(query);

    const [products, total] = await Promise.all([
        productRepository.findWithQueryOptions({ filter, page, limit, fields, sort }),
        productRepository.countDocuments(filter),
    ]);

    const pageSize = resolvePageSize(limit, env.pagination.productsPerPage);

    return { products, meta: buildPageMeta(resolvePage(page), pageSize, total) };
};

const getProduct = async (productId: ObjectIdLike): Promise<ProductDocument> => {
    const product = await productRepository.findByIdWithReviews(productId);
    if (!product) throw AppError.notFound("Product not found");
    return product;
};

export const productService = {
    createProduct,
    updateProduct,
    deleteProduct,
    listProducts,
    listProductsByCategory,
    getProduct,
};
