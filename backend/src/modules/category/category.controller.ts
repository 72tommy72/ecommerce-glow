import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { categoryService } from "./category.service.js";

export const createCategory = asyncHandler(async (req, res) => {
    const category = await categoryService.createCategory({
        name: req.body.name,
        file: req.file,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({ success: true, data: category });
});

export const updateCategory = asyncHandler(async (req, res) => {
    await categoryService.updateCategory({
        categoryId: req.params.categoryId,
        name: req.body.name,
        file: req.file,
    });

    return res.status(201).json({ success: true });
});

export const deleteCategory = asyncHandler(async (req, res) => {
    await categoryService.deleteCategory(req.params.categoryId);

    return res.status(201).json({
        success: true,
        data: "category deleted successfully",
    });
});

export const allCategories = asyncHandler(async (req, res) => {
    const categories = await categoryService.listCategories();

    return res.status(200).json({ success: true, data: categories });
});
