import mongoose, {
    model,
    Schema,
    Types,
    type HydratedDocument,
    type Model,
    type Query,
} from "mongoose";
import { env } from "../../config/env.js";
import { resolvePage, resolvePageSize } from "../../shared/pagination.js";
import type { StoredImage } from "../../shared/types.js";

export interface IProduct {
    _id: Types.ObjectId;
    name: string;
    description?: string;
    images: StoredImage[];
    defaultImage: StoredImage;
    /** Cloudinary sub-folder holding every image of this product. */
    cloudFolder?: string;
    availableItems: number;
    soldItems: number;
    price: number;
    discount?: number;
    /** Maintained by the review module — never write these by hand. */
    averageRating: number;
    totalReviews: number;
    createdBy: Types.ObjectId;
    category?: Types.ObjectId;
    subCategory?: Types.ObjectId;
    brand?: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export interface IProductVirtuals {
    /** Price after applying the discount percentage. */
    finalPrice: number;
}

export interface IProductMethods {
    /** True when the requested quantity can be fulfilled. */
    inStock(requiredQuantity: number): boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface ProductQueryHelpers {
    paginate(
        this: Query<any, any>,
        page?: unknown,
        limit?: unknown
    ): Query<any, any> & ProductQueryHelpers;
    customSelect(this: Query<any, any>, fields?: unknown): Query<any, any> & ProductQueryHelpers;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export type ProductModelType = Model<IProduct, ProductQueryHelpers, IProductMethods, IProductVirtuals>;
export type ProductDocument = HydratedDocument<IProduct, IProductMethods & IProductVirtuals>;

export const productSchema = new Schema<
    IProduct,
    ProductModelType,
    IProductMethods,
    ProductQueryHelpers,
    IProductVirtuals
>(
    {
        name: { type: String, required: true, minLength: 2, maxLength: 50 },
        description: String,
        images: [
            {
                id: { type: String, required: true },
                url: { type: String, required: true },
            },
        ],
        defaultImage: {
            id: { type: String, required: true },
            url: { type: String, required: true },
        },
        cloudFolder: { type: String },
        availableItems: { type: Number, min: 1, required: true },
        soldItems: { type: Number, default: 0 },
        price: { type: Number, required: true, min: 1 },
        discount: { type: Number, min: 1, max: 100 },
        averageRating: { type: Number, default: 0, min: 0, max: 5 },
        totalReviews: { type: Number, default: 0, min: 0 },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        category: { type: Schema.Types.ObjectId, ref: "Category" },
        subCategory: { type: Schema.Types.ObjectId, ref: "SubCategory" },
        brand: { type: Schema.Types.ObjectId, ref: "Brand" },
    },
    {
        timestamps: true,
        strictQuery: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

productSchema.virtual("finalPrice").get(function getFinalPrice(this: IProduct): number {
    if (!this.price) return 0;
    const discount = this.discount ?? 0;
    return Number(Number.parseFloat(String(this.price - (this.price * discount) / 100)).toFixed(2));
});

/** Reviews of this product, available through `.populate("reviews")`. */
productSchema.virtual("reviews", {
    ref: "Review",
    localField: "_id",
    foreignField: "productId",
});

productSchema.methods.inStock = function inStock(this: IProduct, requiredQuantity: number): boolean {
    return this.availableItems >= requiredQuantity;
};

/* ------------------------------ query helpers ----------------------------- */

/*
 * The assignment is cast because a query helper returns the query it was
 * called on, and TypeScript cannot see that the returned query still carries
 * the helpers it was reached through.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
productSchema.query.paginate = function paginate(this: any, page?: unknown, limit?: unknown) {
    const pageSize = resolvePageSize(limit, env.pagination.productsPerPage);
    const skip = pageSize * (resolvePage(page) - 1);

    return this.skip(skip).limit(pageSize);
};

productSchema.query.customSelect = function customSelect(this: any, fields?: unknown) {
    if (!fields) return this;

    const modelKeys = Object.keys(productSchema.paths);
    const requestedKeys = String(fields)
        .split(/[\s,]+/)
        .filter(Boolean);
    const matchedKeys = requestedKeys.filter((key) => modelKeys.includes(key));

    return matchedKeys.length ? this.select(matchedKeys) : this;
};

// Weighted text index backing /search. Name matters more than description,
// which matters more than the slug.
productSchema.index(
    { name: "text", description: "text", slug: "text" },
    { weights: { name: 10, description: 4, slug: 1 }, name: "product_text" }
);

// Catalogue browsing filters by category or brand and sorts by one of these.
productSchema.index({ category: 1, availableItems: -1 });
productSchema.index({ brand: 1 });
productSchema.index({ soldItems: -1 });
productSchema.index({ averageRating: -1 });
productSchema.index({ price: 1 });

export const Product =
    (mongoose.models.Product as ProductModelType) ??
    model<IProduct, ProductModelType>("Product", productSchema);
