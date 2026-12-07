import slugify from "slugify";
import { AppError } from "../../shared/appError.js";
import type { ObjectIdLike } from "../../shared/types.js";
import {
    buildFolder,
    destroyFile,
    uploadToFolder,
} from "../../shared/services/cloudStorage.service.js";
import { productRepository } from "../product/product.repository.js";
import { brandRepository } from "./brand.repository.js";
import type { BrandDocument } from "./brand.model.js";

const CLOUD_FOLDER = "Brand";

export interface CreateBrandInput {
    name: string;
    categoryId?: ObjectIdLike;
    file?: Express.Multer.File;
    userId: ObjectIdLike;
}

const createBrand = async ({
    name,
    categoryId,
    file,
    userId,
}: CreateBrandInput): Promise<BrandDocument> => {
    if (await brandRepository.findByName(name)) {
        throw AppError.conflict(`duplicate brand name ${name}`);
    }

    if (!file) throw AppError.badRequest("image is required");

    const image = await uploadToFolder(file.path, buildFolder(CLOUD_FOLDER));

    return brandRepository.create({
        name,
        slug: slugify(name),
        categoryId: categoryId as never,
        image,
        createdBy: userId as never,
        updatedBy: userId as never,
    }) as Promise<BrandDocument>;
};

export interface UpdateBrandInput {
    brandId: ObjectIdLike;
    name?: string;
    file?: Express.Multer.File;
    userId: ObjectIdLike;
}

const updateBrand = async ({
    brandId,
    name,
    file,
    userId,
}: UpdateBrandInput): Promise<BrandDocument> => {
    const brand = await brandRepository.findById(brandId);
    if (!brand) throw AppError.notFound(`Invalid brand ${String(brandId)}`);

    // an unchanged name is simply ignored — only a real rename is validated
    if (name && name !== brand.name) {
        if (await brandRepository.findByName(name)) {
            throw AppError.conflict("duplicate brand name");
        }
        brand.name = name;
        brand.slug = slugify(name);
    }

    if (file) {
        const previousImageId = brand.image?.id;
        brand.image = await uploadToFolder(file.path, buildFolder(CLOUD_FOLDER));
        if (previousImageId) await destroyFile(previousImageId);
    }

    brand.updatedBy = userId as never;
    await brand.save();

    return brand;
};

const deleteBrand = async (brandId: ObjectIdLike): Promise<boolean> => {
    const brand = await brandRepository.findByIdAndDelete(brandId);
    if (!brand) throw AppError.notFound(`Brand with ID ${String(brandId)} not found`);

    if (brand.image?.id) await destroyFile(brand.image.id);

    return true;
};

/** Adds `productsCount` so the storefront filters can show totals. */
const listBrands = async (): Promise<Record<string, unknown>[]> => {
    const [brands, counts] = await Promise.all([
        brandRepository.findAll(),
        productRepository.countGroupedBy("brand"),
    ]);

    return brands.map((brand) => ({
        ...(brand.toJSON() as Record<string, unknown>),
        productsCount: counts[String(brand._id)] ?? 0,
    }));
};

export const brandService = { createBrand, updateBrand, deleteBrand, listBrands };
