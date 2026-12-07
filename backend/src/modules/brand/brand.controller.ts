import { requireUser } from "../../shared/requireUser.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { brandService } from "./brand.service.js";

export const createBrand = asyncHandler(async (req, res) => {
    const brand = await brandService.createBrand({
        name: req.body.name,
        categoryId: req.body.categoryId,
        file: req.file,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({ success: true, data: brand });
});

export const updateBrand = asyncHandler(async (req, res) => {
    const brand = await brandService.updateBrand({
        brandId: req.params.brandId,
        name: req.body.name,
        file: req.file,
        userId: requireUser(req)._id,
    });

    return res.status(201).json({ success: true, message: "brand updated successfully", data: brand });
});

export const deleteBrand = asyncHandler(async (req, res) => {
    await brandService.deleteBrand(req.params.brandId);

    return res.status(200).json({ success: true, message: "brand deleted successfully" });
});

export const allBrands = asyncHandler(async (req, res) => {
    const brands = await brandService.listBrands();

    return res.status(200).json({ message: "success", brands });
});
