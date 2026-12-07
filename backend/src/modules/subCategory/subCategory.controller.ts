import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { subCategoryService } from "./subCategory.service.js";

export const createSubCategory = asyncHandler(async (req, res) => {
    const subCategory = await subCategoryService.createSubCategory({
        categoryId: req.params.categoryId,
        name: req.body.name,
        file: req.file,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({ success: true, data: subCategory });
});

export const updateSubCategory = asyncHandler(async (req, res) => {
    const subCategory = await subCategoryService.updateSubCategory({
        categoryId: req.params.categoryId,
        subCategoryId: req.params.subCategoryId,
        name: req.body.name,
        file: req.file,
    });

    return res.status(201).json({
        success: true,
        message: "subcategory updated successfully",
        data: subCategory,
    });
});

export const deleteSubCategory = asyncHandler(async (req, res) => {
    await subCategoryService.deleteSubCategory({
        categoryId: req.params.categoryId,
        subCategoryId: req.params.subCategoryId,
    });

    return res.status(200).json({ success: true, message: "subcategory deleted successfully" });
});

export const allSubCategories = asyncHandler(async (req, res) => {
    const subCategories = await subCategoryService.listSubCategories();

    return res.status(200).json({ success: true, data: subCategories });
});
