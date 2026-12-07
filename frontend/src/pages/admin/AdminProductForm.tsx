import type { ChangeEvent, FormEvent } from "react";
import type { Brand, Category, SubCategory } from "../../types/models";
import { getErrorMessage } from "../../lib/errors";
interface ProductForm {
    name: string;
    description: string;
    price: string | number;
    discount: string | number;
    availableItems: string | number;
    category: string;
    subCategory: string;
    brand: string;
}
interface Taxonomy {
    categories: Category[];
    subCategories: SubCategory[];
    brands: Brand[];
}
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api, { adminApi } from "../../lib/api";
import { idOf, productImage } from "../../lib/format";
import { Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

const EMPTY = {
    name: "",
    description: "",
    price: "",
    discount: "",
    availableItems: "",
    category: "",
    subCategory: "",
    brand: "",
};

export default function AdminProductForm() {
    const t = useT();
    const { productId } = useParams();
    const navigate = useNavigate();
    const isEdit = Boolean(productId);

    const mainInputRef = useRef<HTMLInputElement>(null);
    const subInputRef = useRef<HTMLInputElement>(null);

    const [form, setForm] = useState<ProductForm>(EMPTY);
    const [mainImage, setMainImage] = useState<File | null>(null);
    const [subImages, setSubImages] = useState<File[]>([]);
    const [preview, setPreview] = useState<string | null>(null);
    const [taxonomy, setTaxonomy] = useState<Taxonomy>({ categories: [], subCategories: [], brands: [] });
    const [status, setStatus] = useState<{ loading: boolean; saving: boolean; error: string | null }>({
        loading: isEdit,
        saving: false,
        error: null,
    });

    useEffect(() => {
        Promise.all([
            api.categories().catch(() => []),
            api.subCategories().catch(() => []),
            api.brands().catch(() => []),
        ]).then(([categories, subCategories, brands]) =>
            setTaxonomy({ categories, subCategories, brands })
        );
    }, []);

    useEffect(() => {
        if (!isEdit) return;

        api.product(productId)
            .then((product) => {
                setForm({
                    name: product.name ?? "",
                    description: product.description ?? "",
                    price: product.price ?? "",
                    discount: product.discount ?? "",
                    availableItems: product.availableItems ?? "",
                    category: idOf(product.category),
                    subCategory: idOf(product.subCategory),
                    brand: idOf(product.brand),
                });
                setPreview(productImage(product));
                setStatus((current) => ({ ...current, loading: false }));
            })
            .catch((error: unknown) =>
                setStatus({ loading: false, saving: false, error: getErrorMessage(error) })
            );
    }, [isEdit, productId]);

    /** Subcategories are scoped to the selected category. */
    const availableSubCategories = useMemo(() => {
        if (!form.category) return taxonomy.subCategories;
        return taxonomy.subCategories.filter((item) => idOf(item.categoryId) === form.category);
    }, [taxonomy.subCategories, form.category]);

    const update =
        (field: keyof ProductForm) =>
        (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setForm((current) => ({ ...current, [field]: event.target.value }));

    const pickMainImage = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setMainImage(file);
        setPreview(URL.createObjectURL(file));
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setStatus((current) => ({ ...current, saving: true, error: null }));

        if (!isEdit && !mainImage) {
            setStatus((current) => ({ ...current, saving: false, error: "A primary image is required" }));
            return;
        }

        const data = new FormData();
        Object.entries(form).forEach(([key, value]) => {
            if (value !== "" && value !== null && value !== undefined) data.append(key, String(value));
        });
        if (mainImage) data.append("defaultImage", mainImage);
        subImages.forEach((file) => data.append("subImages", file));

        try {
            if (isEdit) await adminApi.updateProduct(productId, data);
            else await adminApi.createProduct(data);
            navigate("/admin/products");
        } catch (error) {
            setStatus((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    if (status.loading) return <Loading label={t("loading_product")} />;

    return (
        <div className="max-w-max-width mx-auto">
            <div className="flex flex-col gap-stack-lg">
                <div className="flex justify-between items-end border-b border-outline-variant pb-stack-md">
                    <div>
                        <h1 className="font-display-lg text-display-lg text-primary tracking-tighter">
                            
                            {t("inventory_console")}
                        </h1>
                        <p className="font-body-main text-body-main text-secondary mt-1">
                            
                            {t("configure_your_product_s_visual_identity_and_met")}
                        </p>
                    </div>
                </div>

                <form className="grid grid-cols-12 gap-gutter" onSubmit={submit}>
                    {/* Primary details */}
                    <div className="col-span-12 lg:col-span-8 flex flex-col gap-stack-lg">
                        <div className="bg-surface-container-lowest border border-outline-variant p-8 flex flex-col gap-stack-md">
                            <h2 className="font-label-micro text-label-micro text-secondary uppercase tracking-widest mb-2">
                                
                                {t("core_identity")}
                            </h2>

                            <div className="flex flex-col gap-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase">
                                    
                                    {t("product_name")}
                                </label>
                                <input
                                    className="w-full bg-surface border border-outline-variant px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all placeholder:text-outline"
                                    onChange={update("name")}
                                    placeholder={t("e_g_modular_archival_vessel_v1")}
                                    required
                                    type="text"
                                    value={form.name}
                                />
                            </div>

                            <div className="flex flex-col gap-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase">
                                    
                                    {t("description")}
                                </label>
                                <textarea
                                    className="w-full bg-surface border border-outline-variant px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all placeholder:text-outline resize-none"
                                    onChange={update("description")}
                                    placeholder={t("describe_the_material_form_and_philosophy_of_the")}
                                    rows={6}
                                    value={form.description}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-gutter">
                                <div className="flex flex-col gap-2">
                                    <label className="font-label-micro text-label-micro text-secondary uppercase">{t("price")}</label>
                                    <input
                                        className="w-full bg-surface border border-outline-variant px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all"
                                        min={1}
                                        onChange={update("price")}
                                        placeholder="0.00"
                                        required
                                        type="number"
                                        value={form.price}
                                    />
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="font-label-micro text-label-micro text-secondary uppercase">
                                        
                                        {t("discount")}
                                    </label>
                                    <input
                                        className="w-full bg-surface border border-outline-variant px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all"
                                        max={100}
                                        min={1}
                                        onChange={update("discount")}
                                        placeholder="0"
                                        type="number"
                                        value={form.discount}
                                    />
                                </div>
                            </div>

                            <div className="flex flex-col gap-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase">
                                    
                                    {t("stock_quantity")}
                                </label>
                                <input
                                    className="w-full bg-surface border border-outline-variant px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all"
                                    min={1}
                                    onChange={update("availableItems")}
                                    placeholder={t("available_units")}
                                    required
                                    type="number"
                                    value={form.availableItems}
                                />
                            </div>
                        </div>

                        <div className="bg-surface-container-lowest border border-outline-variant p-8 flex flex-col gap-stack-md">
                            <h2 className="font-label-micro text-label-micro text-secondary uppercase tracking-widest mb-2">
                                
                                {t("classification")}
                            </h2>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
                                {(
                                    [
                                        { field: "category", label: t("category"), options: taxonomy.categories },
                                        {
                                            field: "subCategory",
                                            label: t("subcategory"),
                                            options: availableSubCategories,
                                        },
                                        { field: "brand", label: t("brand"), options: taxonomy.brands },
                                    ] as {
                                        field: keyof ProductForm;
                                        label: string;
                                        options: { _id: string; name: string }[];
                                    }[]
                                ).map((select) => (
                                    <div className="flex flex-col gap-2" key={select.field}>
                                        <label className="font-label-micro text-label-micro text-secondary uppercase">
                                            {select.label}
                                        </label>
                                        <select
                                            className="w-full bg-surface border border-outline-variant px-4 py-3 font-body-main text-body-main focus:outline-none focus:border-primary transition-all cursor-pointer"
                                            onChange={update(select.field)}
                                            value={form[select.field]}
                                        >
                                            <option value="">{t("select")} {select.label}</option>
                                            {select.options.map((option) => (
                                                <option key={option._id} value={option._id}>
                                                    {option.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Visual assets */}
                    <div className="col-span-12 lg:col-span-4 flex flex-col gap-stack-lg">
                        <div className="bg-surface-container-lowest border border-outline-variant p-8 flex flex-col gap-stack-md sticky top-24">
                            <h2 className="font-label-micro text-label-micro text-secondary uppercase tracking-widest mb-2">
                                
                                {t("visual_assets")}
                            </h2>

                            <div className="flex flex-col gap-4">
                                <label className="font-label-micro text-label-micro text-secondary uppercase">
                                    
                                    {t("primary_catalog_image_4_5")}
                                </label>
                                <button
                                    className="aspect-[4/5] border-2 border-dashed border-outline-variant flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-surface-container-low transition-all overflow-hidden relative"
                                    onClick={() => mainInputRef.current?.click()}
                                    type="button"
                                >
                                    {preview ? (
                                        <img alt={t("preview")} className="w-full h-full object-cover" src={preview} />
                                    ) : (
                                        <div className="flex flex-col items-center justify-center text-center p-6">
                                            <Icon className="!text-[48px] text-outline-variant mb-2" name="cloud_upload" />
                                            <p className="font-body-main text-body-main text-secondary">
                                                
                                                {t("click_to_upload_primary_image")}
                                            </p>
                                            <p className="font-label-micro text-[10px] text-outline mt-2">
                                                
                                                {t("n_4_5_ratio_recommended")}
                                            </p>
                                        </div>
                                    )}
                                </button>
                                <input
                                    accept="image/*"
                                    className="hidden"
                                    onChange={pickMainImage}
                                    ref={mainInputRef}
                                    type="file"
                                />
                            </div>

                            <div className="flex flex-col gap-4">
                                <label className="font-label-micro text-label-micro text-secondary uppercase">
                                    
                                    {t("detail_shots_max_3")}
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    {[0, 1, 2].map((slot) => (
                                        <button
                                            className="aspect-square border border-dashed border-outline-variant flex items-center justify-center cursor-pointer hover:bg-surface-container-low transition-all overflow-hidden"
                                            key={slot}
                                            onClick={() => subInputRef.current?.click()}
                                            type="button"
                                        >
                                            {subImages[slot] ? (
                                                <img
                                                    alt={`Detail ${slot + 1}`}
                                                    className="w-full h-full object-cover"
                                                    src={URL.createObjectURL(subImages[slot])}
                                                />
                                            ) : (
                                                <Icon className="text-outline-variant" name="add" />
                                            )}
                                        </button>
                                    ))}
                                </div>
                                <input
                                    accept="image/*"
                                    className="hidden"
                                    multiple
                                    onChange={(event) =>
                                        setSubImages(Array.from(event.target.files ?? []).slice(0, 3) as File[])
                                    }
                                    ref={subInputRef}
                                    type="file"
                                />
                            </div>

                            <div className="mt-4 pt-6 border-t border-outline-variant">
                                <div className="flex items-start gap-3">
                                    <Icon className="text-on-primary-container" name="info" />
                                    <p className="text-[12px] text-secondary leading-relaxed">
                                        {isEdit
                                            ? "Uploading new images replaces the existing ones. Leave empty to keep them."
                                            : "Images should be shot on flat, light-grey backgrounds with consistent lighting."}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {status.error && (
                        <p className="col-span-12 font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                            {status.error}
                        </p>
                    )}

                    <div className="col-span-12 flex justify-end items-center gap-gutter pt-stack-lg border-t border-outline-variant">
                        <button
                            className="text-secondary font-button-text text-button-text px-6 py-2 hover:text-primary transition-colors"
                            onClick={() => navigate("/admin/products")}
                            type="button"
                        >
                            
                            {t("discard")}
                        </button>
                        <button
                            className="bg-primary text-on-primary px-12 py-3 font-button-text text-button-text transition-all hover:opacity-90 active:scale-95 disabled:opacity-50"
                            disabled={status.saving}
                            type="submit"
                        >
                            {status.saving ? "Saving…" : isEdit ? "Save Changes" : "Publish Product"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
