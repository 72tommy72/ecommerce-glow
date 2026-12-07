import { BaseRepository } from "../../shared/baseRepository.js";
import { Category, type ICategory } from "./category.model.js";

class CategoryRepository extends BaseRepository<ICategory> {
    constructor() {
        super(Category);
    }

    findAllWithSubCategories() {
        return this.find({}, { populate: { path: "subCategory", select: "name" } });
    }
}

export const categoryRepository = new CategoryRepository();
