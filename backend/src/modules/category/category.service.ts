import slugify from "slugify";
import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import {
    buildFolder,
    destroyFile,
    replaceFile,
    uploadToFolder,
} from "../../shared/services/cloudStorage.service.js";
import { productRepository } from "../product/product.repository.js";
import { categoryRepository } from "./category.repository.js";
import type { CategoryDocument } from "./category.model.js";

const CLOUD_FOLDER = "category";

export interface CreateCategoryInput {
    name: string;
    file?: Express.Multer.File;
    userId: ObjectIdLike;
}

const createCategory = async ({
    name,
    file,
    userId,
}: CreateCategoryInput): Promise<CategoryDocument> => {
    if (!file) throw AppError.badRequest("category Image is required");

    const image = await uploadToFolder(file.path, buildFolder(CLOUD_FOLDER));

    return categoryRepository.create({
        name,
        createdBy: userId as never,
        image,
        slug: slugify(name),
    }) as Promise<CategoryDocument>;
};

export interface UpdateCategoryInput {
    categoryId: ObjectIdLike;
    name?: string;
    file?: Express.Multer.File;
}

const updateCategory = async ({
    categoryId,
    name,
    file,
}: UpdateCategoryInput): Promise<CategoryDocument> => {
    const category = await categoryRepository.findById(categoryId);
    if (!category) throw AppError.notFound("Category not found");

    if (name) {
        category.name = name;
        category.slug = slugify(name);
    }

    if (file) {
        const { url } = await replaceFile(file.path, category.image.id);
        category.image.url = url;
    }

    await category.save();
    return category;
};

const deleteCategory = async (categoryId: ObjectIdLike): Promise<boolean> => {
    const category = await categoryRepository.findById(categoryId);
    if (!category) throw AppError.notFound("category not found");

    await destroyFile(category.image.id);
    await categoryRepository.deleteById(category._id);

    return true;
};

/** Adds `productsCount` so the storefront filters can show totals. */
const listCategories = async (): Promise<Record<string, unknown>[]> => {
    const [categories, counts] = await Promise.all([
        categoryRepository.findAllWithSubCategories(),
        productRepository.countGroupedBy("category"),
    ]);

    return categories.map((category) => ({
        ...(category.toJSON() as Record<string, unknown>),
        productsCount: counts[String(category._id)] ?? 0,
    }));
};

export const categoryService = {
    createCategory,
    updateCategory,
    deleteCategory,
    listCategories,
};
