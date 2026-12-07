import { BaseRepository } from "../../shared/baseRepository.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { SubCategory, type ISubCategory } from "./subCategory.model.js";

class SubCategoryRepository extends BaseRepository<ISubCategory> {
    constructor() {
        super(SubCategory);
    }

    findAllWithCategory() {
        return this.find({}, { populate: "categoryId", sort: { createdAt: -1 } });
    }

    findByCategory(categoryId: ObjectIdLike) {
        return this.find({ categoryId });
    }
}

export const subCategoryRepository = new SubCategoryRepository();
