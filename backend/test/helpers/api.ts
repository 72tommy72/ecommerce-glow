import request from "supertest";
import mongoose from "mongoose";
import type { Express } from "express";
import { createApp } from "../../src/app.js";
import { User } from "../../src/modules/user/user.model.js";
import { Product } from "../../src/modules/product/product.model.js";
import { Category } from "../../src/modules/category/category.model.js";
import { SubCategory } from "../../src/modules/subCategory/subCategory.model.js";
import { Brand } from "../../src/modules/brand/brand.model.js";
import type { UserRole } from "../../src/shared/constants.js";

let app: Express | null = null;

/** One app instance across the suite; building it per test is wasteful. */
export const getApp = (): Express => {
    if (!app) app = createApp();
    return app;
};

const image = { url: "https://example.test/i.png", id: "test/i" };

export interface SeededTaxonomy {
    categoryId: mongoose.Types.ObjectId;
    subCategoryId: mongoose.Types.ObjectId;
    brandId: mongoose.Types.ObjectId;
}

export const seedTaxonomy = async (ownerId: mongoose.Types.ObjectId): Promise<SeededTaxonomy> => {
    const category = await Category.create({
        name: "Seating",
        slug: "seating",
        image,
        createdBy: ownerId,
    });
    const subCategory = await SubCategory.create({
        name: "Lounge",
        slug: "lounge",
        image,
        categoryId: category._id,
        createdBy: ownerId,
    });
    const brand = await Brand.create({
        name: "Test Brand",
        slug: "test-brand",
        image,
        createdBy: ownerId,
    });

    return { categoryId: category._id, subCategoryId: subCategory._id, brandId: brand._id };
};

export const seedProduct = async (
    ownerId: mongoose.Types.ObjectId,
    taxonomy: SeededTaxonomy,
    overrides: Record<string, unknown> = {}
) =>
    Product.create({
        name: "Orbital Lounge",
        description: "A low-slung lounge chair.",
        price: 100,
        availableItems: 10,
        cloudFolder: "test",
        defaultImage: image,
        createdBy: ownerId,
        category: taxonomy.categoryId,
        subCategory: taxonomy.subCategoryId,
        brand: taxonomy.brandId,
        ...overrides,
    });

export interface TestUser {
    id: mongoose.Types.ObjectId;
    email: string;
    password: string;
    token: string;
}

/**
 * Registers through the API, then confirms directly.
 *
 * Registration goes through HTTP because that path is under test; the
 * confirmation is written straight to the database because the activation link
 * arrives by email, which no test should depend on.
 */
export const registerAndLogin = async (
    overrides: { email?: string; role?: UserRole } = {}
): Promise<TestUser> => {
    /*
     * The fixture keeps a space in the name and a `.dev` address on purpose.
     *
     * Both were rejected by the original rules — `userName` was `alphanum()`
     * and the e-mail TLD allowlist was `["com", "net"]` — so this pair is now
     * the regression test for the two of them. A shop selling in Egypt that
     * refuses `.eg` addresses and every Arabic name is not a validation
     * preference, it is a defect.
     */
    const suffix = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
    const email = overrides.email ?? `user${suffix}@test.dev`;
    const password = "Str0ngPassw0rd!";
    // Unique per user: the name is a display name and no longer carries a
    // unique index, but a test should not depend on that either way.
    const userName = `Test User ${suffix.slice(-6)}`;

    await request(getApp())
        .post("/auth/register")
        .send({ userName, email, password, confirmPassword: password })
        .expect((response) => {
            if (response.status >= 400) {
                throw new Error(`register failed: ${response.status} ${JSON.stringify(response.body)}`);
            }
        });

    const update: Record<string, unknown> = { isConfirmed: true };
    if (overrides.role) update.role = overrides.role;
    await User.updateOne({ email: email.toLowerCase() }, update);

    const login = await request(getApp()).post("/auth/login").send({ email, password });
    if (login.status >= 400) {
        throw new Error(`login failed: ${login.status} ${JSON.stringify(login.body)}`);
    }

    const token = login.body.token ?? login.body.data?.token ?? login.body.results;
    const user = await User.findOne({ email: email.toLowerCase() });

    return { id: user!._id, email, password, token };
};

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
