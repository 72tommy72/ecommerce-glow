/**
 * Fills an empty database with a small catalogue so the storefront has
 * something to render.
 *
 * The Stitch screens ship with placeholder images baked into the markup; this
 * app reads its images from the database instead, so a fresh install shows
 * empty grids until something is in there.
 *
 * Images point at Lorem Picsum in grayscale, which suits the monochrome
 * editorial palette and needs no Cloudinary upload. Replace them from the
 * admin console whenever you have real photography.
 *
 * Usage:  npm run seed                          (creates an admin if none exists)
 *         npm run seed you@example.com          (own the catalogue with this account)
 *         npm run seed -- --reset               (wipes the seeded catalogue first)
 */
import { connectDB, disconnectDB } from "../src/config/database.js";
import { User } from "../src/modules/user/user.model.js";
import { Category } from "../src/modules/category/category.model.js";
import { SubCategory } from "../src/modules/subCategory/subCategory.model.js";
import { Brand } from "../src/modules/brand/brand.model.js";
import { Product } from "../src/modules/product/product.model.js";
import { USER_ROLES } from "../src/shared/constants.js";
import { hashPassword } from "../src/shared/services/password.service.js";

const args = process.argv.slice(2);
const reset = args.includes("--reset");
const email = args.find((argument) => argument.includes("@"));

/** Deterministic grayscale placeholder — the same seed always returns the same photo. */
const image = (seed: string, width = 900, height = 1125) => ({
    id: `seed/${seed}`,
    url: `https://picsum.photos/seed/${seed}/${width}/${height}?grayscale`,
});

const slugify = (value: string) => value.toLowerCase().replace(/\s+/g, "-");

const CATALOGUE = [
    {
        category: "Seating",
        subCategories: ["Lounge Chairs", "Stools"],
        products: [
            { name: "Orbital Lounge", price: 1850, stock: 12, description: "A low-slung lounge chair in bent ash with a wool bouclé shell." },
            { name: "Monolith Stool", price: 420, stock: 30, description: "Solid oak stool cut from a single block, oiled by hand." },
            { name: "Bouclé Form Chair", price: 1290, stock: 8, discount: 15, description: "Sculptural occasional chair with a powder-coated steel frame." },
            { name: "Strata Bench", price: 960, stock: 6, description: "Layered plywood bench with an exposed edge profile." },
        ],
    },
    {
        category: "Lighting",
        subCategories: ["Pendants", "Table Lamps"],
        products: [
            { name: "Amber Flux Light", price: 540, stock: 25, description: "Hand-blown glass pendant diffusing a warm, even glow." },
            { name: "Brushed Linear Lamp", price: 380, stock: 18, description: "Brushed aluminium table lamp with a weighted base." },
            { name: "Orbital Pendant Trio", price: 1120, stock: 5, discount: 20, description: "Three opal spheres suspended on blackened brass stems." },
            { name: "Tecton Floor Light", price: 780, stock: 10, description: "Architectural floor lamp with an adjustable shade arm." },
        ],
    },
    {
        category: "Objects",
        subCategories: ["Vessels", "Textiles"],
        products: [
            { name: "Monolith Vessel 01", price: 220, stock: 40, description: "Matte stoneware vessel, wheel-thrown and unglazed." },
            { name: "Tecton Nesting Set", price: 340, stock: 22, description: "A set of three nesting trays in blackened ash." },
            { name: "Strata Textile", price: 180, stock: 35, description: "Handwoven wool throw with a tonal grid weave." },
            { name: "Grid System 04", price: 290, stock: 14, discount: 10, description: "Modular steel shelving unit for books and objects." },
        ],
    },
] as const;

const BRANDS = ["Aalto Works", "Nord Atelier", "Studio Kine", "Form & Field"];

try {
    await connectDB();

    // Every catalogue record needs an owner; prefer the address passed in,
    // else any admin.
    let owner = email
        ? await User.findOne({ email: email.toLowerCase() })
        : await User.findOne({ role: USER_ROLES.ADMIN });

    /**
     * On a fresh install there is no admin to own anything, and the obvious
     * instruction — go and register one — does not work either, because
     * registration leaves the account unconfirmed and confirming it needs a
     * mail server. Refusing here would make seeding impossible on exactly the
     * database that most needs it, so the owner is created instead.
     */
    if (!owner) {
        const address = (email ?? "admin@studio.local").toLowerCase();
        const password = `seed-${Math.floor(100000 + Math.random() * 900000)}!A`;

        owner = await User.create({
            userName: address.split("@")[0].slice(0, 30),
            email: address,
            password: hashPassword(password),
            role: USER_ROLES.ADMIN,
            isConfirmed: true,
        });

        console.log("👤 No admin existed, so one was created for you:");
        console.log(`     email:    ${address}`);
        console.log(`     password: ${password}`);
        console.log("   Change it from the account page once you are in.");
        console.log("");
    }

    if (reset) {
        await Promise.all([
            Product.deleteMany({ cloudFolder: "seed" }),
            SubCategory.deleteMany({ "image.id": /^seed\// }),
            Brand.deleteMany({ "image.id": /^seed\// }),
            Category.deleteMany({ "image.id": /^seed\// }),
        ]);
        console.log("🧹 Removed the previously seeded catalogue");
    }

    const brands = await Promise.all(
        BRANDS.map((name) =>
            Brand.findOneAndUpdate(
                { slug: slugify(name) },
                {
                    name,
                    slug: slugify(name),
                    image: image(`brand-${slugify(name)}`, 600, 600),
                    createdBy: owner._id,
                },
                { new: true, upsert: true, setDefaultsOnInsert: true }
            )
        )
    );

    let productCount = 0;

    for (const entry of CATALOGUE) {
        const category = await Category.findOneAndUpdate(
            { slug: slugify(entry.category) },
            {
                name: entry.category,
                slug: slugify(entry.category),
                image: image(`category-${slugify(entry.category)}`),
                createdBy: owner._id,
            },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        const subCategories = await Promise.all(
            entry.subCategories.map((name) =>
                SubCategory.findOneAndUpdate(
                    { slug: slugify(name), categoryId: category!._id },
                    {
                        name,
                        slug: slugify(name),
                        image: image(`sub-${slugify(name)}`, 600, 600),
                        categoryId: category!._id,
                        createdBy: owner._id,
                    },
                    { new: true, upsert: true, setDefaultsOnInsert: true }
                )
            )
        );

        for (const [index, product] of entry.products.entries()) {
            // Products are matched by name: unlike categories and brands, the
            // product schema has no slug field.
            const key = slugify(product.name);

            await Product.findOneAndUpdate(
                { name: product.name },
                {
                    name: product.name,
                    description: product.description,
                    price: product.price,
                    ...("discount" in product ? { discount: product.discount } : {}),
                    availableItems: product.stock,
                    defaultImage: image(`product-${key}`),
                    images: [image(`product-${key}-a`), image(`product-${key}-b`), image(`product-${key}-c`)],
                    cloudFolder: "seed",
                    category: category!._id,
                    subCategory: subCategories[index % subCategories.length]!._id,
                    brand: brands[(productCount + index) % brands.length]!._id,
                    createdBy: owner._id,
                },
                { new: true, upsert: true, setDefaultsOnInsert: true }
            );

            productCount += 1;
        }
    }

    console.log(
        `✅ Seeded ${CATALOGUE.length} categories, ${CATALOGUE.length * 2} subcategories, ` +
            `${brands.length} brands and ${productCount} products — owner: ${owner.email}`
    );
} catch (error) {
    console.error("❌ Seed failed:", (error as Error).message);
    process.exit(1);
} finally {
    await disconnectDB();
}
