import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import api, { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { PLACEHOLDER_IMAGE } from "../../lib/format";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import type { Brand, Category, SubCategory } from "../../types/models";
import { useT } from "../../context/LocaleContext";

type TabValue = "categories" | "brands" | "subCategories";

interface TabConfig {
    value: TabValue;
    label: string;
    singular: string;
    /** multipart field name expected by the API */
    field: string;
}

const TABS: TabConfig[] = [
    { value: "categories", label: "categories", singular: "Category", field: "categoryImage" },
    { value: "subCategories", label: "subcategories", singular: "Subcategory", field: "subCategory" },
    { value: "brands", label: "brands", singular: "Brand", field: "BrandImage" },
];

interface Draft {
    id: string | null;
    name: string;
    categoryId: string;
    image: File | null;
    preview: string | null;
}

interface CatalogData {
    categories: Category[];
    brands: Brand[];
    subCategories: SubCategory[];
}

type CatalogItem = (Category | Brand | SubCategory) & { productsCount?: number };

const emptyDraft: Draft = { id: null, name: "", categoryId: "", image: null, preview: null };

const parentCategoryId = (item: SubCategory): string =>
    typeof item.categoryId === "string" ? item.categoryId : (item.categoryId?._id ?? "");

export default function AdminCatalog() {
    const t = useT();
    const [tab, setTab] = useState<TabValue>("categories");
    const [data, setData] = useState<CatalogData>({ categories: [], brands: [], subCategories: [] });
    const [status, setStatus] = useState<{ loading: boolean; error: string | null; saving: boolean }>({
        loading: true,
        error: null,
        saving: false,
    });
    const [draft, setDraft] = useState<Draft | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    const activeTab = TABS.find((item) => item.value === tab) as TabConfig;
    const items = data[tab] as CatalogItem[];

    const load = (): void => {
        setStatus((current) => ({ ...current, loading: true }));
        Promise.all([api.categories(), api.brands(), api.subCategories()])
            .then(([categories, brands, subCategories]) => {
                setData({ categories, brands, subCategories });
                setStatus({ loading: false, error: null, saving: false });
            })
            .catch((error: unknown) =>
                setStatus({ loading: false, error: getErrorMessage(error), saving: false })
            );
    };

    useEffect(load, []);

    const pickImage = (event: ChangeEvent<HTMLInputElement>): void => {
        const file = event.target.files?.[0];
        if (!file) return;
        setDraft((current) =>
            current ? { ...current, image: file, preview: URL.createObjectURL(file) } : current
        );
    };

    const save = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
        event.preventDefault();
        if (!draft) return;

        setStatus((current) => ({ ...current, saving: true, error: null }));

        const body = new FormData();
        body.append("name", draft.name);
        if (draft.image) body.append(activeTab.field, draft.image);

        try {
            if (tab === "categories") {
                if (draft.id) await adminApi.updateCategory(draft.id, body);
                else await adminApi.createCategory(body);
            } else if (tab === "brands") {
                if (draft.id) await adminApi.updateBrand(draft.id, body);
                else await adminApi.createBrand(body);
            } else {
                if (!draft.categoryId) throw new Error("Pick a parent category first");
                if (draft.id) await adminApi.updateSubCategory(draft.categoryId, draft.id, body);
                else await adminApi.createSubCategory(draft.categoryId, body);
            }

            setDraft(null);
            load();
        } catch (error) {
            setStatus((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    const remove = async (item: CatalogItem): Promise<void> => {
        if (!window.confirm(`Delete “${item.name}”?`)) return;

        try {
            if (tab === "categories") await adminApi.deleteCategory(item._id);
            else if (tab === "brands") await adminApi.deleteBrand(item._id);
            else await adminApi.deleteSubCategory(parentCategoryId(item as SubCategory), item._id);
            load();
        } catch (error) {
            setStatus((current) => ({ ...current, error: getErrorMessage(error) }));
        }
    };

    const startEdit = (item: CatalogItem): void =>
        setDraft({
            id: item._id,
            name: item.name,
            categoryId: tab === "subCategories" ? parentCategoryId(item as SubCategory) : "",
            image: null,
            preview: item.image?.url ?? null,
        });

    const subtitleFor = (item: CatalogItem): string => {
        if (tab === "subCategories") {
            const parent = data.categories.find((c) => c._id === parentCategoryId(item as SubCategory));
            return parent ? parent.name : "—";
        }
        return `${item.productsCount ?? 0} items`;
    };

    return (
        <div className="max-w-max-width mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-stack-lg border-b border-outline-variant pb-stack-md">
                <div>
                    <h3 className="font-display-lg text-display-lg text-primary mb-2">{t("inventory_management")}</h3>
                    <div className="flex gap-8">
                        {TABS.map((item) => (
                            <button
                                className={`pb-4 font-button-text text-button-text border-b-2 transition-all ${
                                    tab === item.value
                                        ? "border-primary text-primary"
                                        : "border-transparent text-secondary hover:text-primary"
                                }`}
                                key={item.value}
                                onClick={() => setTab(item.value)}
                                type="button"
                            >
                                {t(item.label)}
                            </button>
                        ))}
                    </div>
                </div>

                <button
                    className="mb-4 bg-primary text-on-primary px-6 py-3 font-button-text text-button-text hover:opacity-90 transition-opacity flex items-center gap-2"
                    onClick={() => setDraft(emptyDraft)}
                    type="button"
                >
                    <Icon className="!text-sm" name="add" />
                    
                    {t("create")} {activeTab.singular}
                </button>
            </div>

            {status.loading && <Loading label={t("loading_catalog")} />}
            {status.error && !draft && <ErrorState message={status.error} />}

            {!status.loading && (
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-gutter">
                    {items.length === 0 && (
                        <p className="text-secondary font-label-micro uppercase tracking-widest">
                            
                            {t("no")} {activeTab.label.toLowerCase()}  {t("yet")}
                        </p>
                    )}

                    {items.map((item) => (
                        <div
                            className="bg-surface-container-lowest border border-outline-variant p-4 flex flex-col hover:border-primary transition-colors duration-200"
                            key={item._id}
                        >
                            <div className="aspect-square w-full mb-4 overflow-hidden bg-surface-container flex items-center justify-center">
                                <img alt={item.name} className="w-full h-full object-cover" src={item.image?.url ?? PLACEHOLDER_IMAGE} />
                            </div>
                            <div className="flex flex-col">
                                <span className="font-body-main font-bold text-primary">{item.name}</span>
                                <span className="font-label-micro text-label-micro text-secondary mt-1">
                                    {subtitleFor(item)}
                                </span>
                            </div>
                            <div className="mt-6 flex gap-4">
                                <button
                                    className="font-label-micro text-label-micro text-secondary hover:text-primary transition-colors"
                                    onClick={() => startEdit(item)}
                                    type="button"
                                >
                                    
                                    {t("edit")}
                                </button>
                                <button
                                    className="font-label-micro text-label-micro text-error hover:opacity-80 transition-opacity"
                                    onClick={() => remove(item)}
                                    type="button"
                                >
                                    
                                    {t("delete")}
                                </button>
                            </div>
                        </div>
                    ))}
                </section>
            )}

            {/* Create / edit modal */}
            {draft && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div
                        className="absolute inset-0 bg-[var(--c-inverse-surface)]/20 backdrop-blur-sm"
                        onClick={() => setDraft(null)}
                        role="presentation"
                    />
                    <div className="relative bg-surface-container-lowest w-full max-w-md border border-outline-variant p-stack-lg">
                        <div className="flex justify-between items-center mb-6">
                            <h4 className="font-display-md text-display-md font-bold text-primary">
                                {draft.id ? "Edit" : "Create"} {activeTab.singular}
                            </h4>
                            <button
                                className="text-secondary hover:text-primary transition-colors"
                                onClick={() => setDraft(null)}
                                type="button"
                            >
                                <Icon name="close" />
                            </button>
                        </div>

                        <form className="space-y-6" onSubmit={save}>
                            <div>
                                <label className="font-label-micro text-label-micro text-secondary block mb-2 uppercase">
                                    {activeTab.singular}  {t("name")}
                                </label>
                                <input
                                    className="w-full border border-outline-variant bg-surface px-4 py-3 focus:outline-none focus:border-primary transition-colors font-body-main"
                                    maxLength={tab === "subCategories" ? 30 : 15}
                                    minLength={tab === "subCategories" ? 3 : 4}
                                    onChange={(event) =>
                                        setDraft((current) =>
                                            current ? { ...current, name: event.target.value } : current
                                        )
                                    }
                                    placeholder={t("e_g_living_room")}
                                    required
                                    type="text"
                                    value={draft.name}
                                />
                            </div>

                            {tab === "subCategories" && (
                                <div>
                                    <label className="font-label-micro text-label-micro text-secondary block mb-2 uppercase">
                                        
                                        {t("parent_category")}
                                    </label>
                                    <select
                                        className="w-full border border-outline-variant bg-surface px-4 py-3 focus:outline-none focus:border-primary transition-colors font-body-main"
                                        onChange={(event) =>
                                            setDraft((current) =>
                                                current ? { ...current, categoryId: event.target.value } : current
                                            )
                                        }
                                        required
                                        value={draft.categoryId}
                                    >
                                        <option value="">{t("select_category")}</option>
                                        {data.categories.map((category) => (
                                            <option key={category._id} value={category._id}>
                                                {category.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label className="font-label-micro text-label-micro text-secondary block mb-2 uppercase">
                                    
                                    {t("thumbnail_image")}
                                </label>
                                <button
                                    className="aspect-square w-full border border-dashed border-outline-variant bg-surface-container flex flex-col items-center justify-center cursor-pointer hover:bg-surface-container-high transition-colors overflow-hidden"
                                    onClick={() => fileRef.current?.click()}
                                    type="button"
                                >
                                    {draft.preview ? (
                                        <img alt={t("preview")} className="w-full h-full object-cover" src={draft.preview} />
                                    ) : (
                                        <>
                                            <Icon className="text-outline mb-2" name="upload_file" />
                                            <p className="font-label-micro text-label-micro text-secondary">
                                                
                                                {t("click_to_upload")}
                                            </p>
                                            <p className="font-label-micro text-[10px] text-outline-variant mt-1">
                                                
                                                {t("png_or_jpg")}
                                            </p>
                                        </>
                                    )}
                                </button>
                                <input accept="image/*" className="hidden" onChange={pickImage} ref={fileRef} type="file" />
                            </div>

                            {status.error && (
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                                    {status.error}
                                </p>
                            )}

                            <div className="flex gap-4 pt-4">
                                <button
                                    className="flex-1 border border-outline-variant bg-surface-container-lowest text-primary py-3 font-button-text text-button-text hover:bg-surface-container transition-colors"
                                    onClick={() => setDraft(null)}
                                    type="button"
                                >
                                    
                                    {t("cancel")}
                                </button>
                                <button
                                    className="flex-1 bg-primary text-on-primary py-3 font-button-text text-button-text hover:opacity-90 transition-opacity disabled:opacity-50"
                                    disabled={status.saving}
                                    type="submit"
                                >
                                    {status.saving ? "Saving…" : draft.id ? "Save" : "Create"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
