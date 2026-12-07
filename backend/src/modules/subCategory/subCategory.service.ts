import slugify from "slugify";
import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import {
    buildFolder,
    destroyFile,
    replaceFile,
    uploadToFolder,
} from "../../shared/services/cloudStorage.service.js";
import { categoryRepository } from "../category/category.repository.js";
import { subCategoryRepository } from "./subCategory.repository.js";
import type { SubCategoryDocument } from "./subCategory.model.js";

const CLOUD_FOLDER = "subCategory";

const assertCategoryExists = async (categoryId: ObjectIdLike): Promise<void> => {
    const category = await categoryRepository.findById(categoryId);
    if (!category) throw AppError.notFound("category not found");
};

export interface CreateSubCategoryInput {
    categoryId: ObjectIdLike;
    name: string;
    file?: Express.Multer.File;
    userId: ObjectIdLike;
}

const createSubCategory = async ({
    categoryId,
    name,
    file,
    userId,
}: CreateSubCategoryInput): Promise<SubCategoryDocument> => {
    if (!file) throw AppError.badRequest("image is required");

    await assertCategoryExists(categoryId);

    const image = await uploadToFolder(file.path, buildFolder(CLOUD_FOLDER));

    return subCategoryRepository.create({
        name,
        createdBy: userId as never,
        image,
        slug: slugify(name),
        categoryId: categoryId as never,
    }) as Promise<SubCategoryDocument>;
};

export interface UpdateSubCategoryInput {
    categoryId: ObjectIdLike;
    subCategoryId: ObjectIdLike;
    name?: string;
    file?: Express.Multer.File;
}

const updateSubCategory = async ({
    categoryId,
    subCategoryId,
    name,
    file,
}: UpdateSubCategoryInput): Promise<SubCategoryDocument> => {
    await assertCategoryExists(categoryId);

    const subCategory = await subCategoryRepository.findById(subCategoryId);
    if (!subCategory) throw AppError.notFound("subCategory not found");

    if (name) {
        subCategory.name = name;
        subCategory.slug = slugify(name);
    }

    if (file) {
        const { url } = await replaceFile(file.path, subCategory.image.id);
        subCategory.image.url = url;
    }

    await subCategory.save();
    return subCategory;
};

const deleteSubCategory = async ({
    categoryId,
    subCategoryId,
}: {
    categoryId: ObjectIdLike;
    subCategoryId: ObjectIdLike;
}): Promise<boolean> => {
    await assertCategoryExists(categoryId);

    const subCategory = await subCategoryRepository.findByIdAndDelete(subCategoryId);
    if (!subCategory) throw AppError.notFound("subCategory not found");

    await destroyFile(subCategory.image.id);
    return true;
};

const listSubCategories = () => subCategoryRepository.findAllWithCategory();

export const subCategoryService = {
    createSubCategory,
    updateSubCategory,
    deleteSubCategory,
    listSubCategories,
};
