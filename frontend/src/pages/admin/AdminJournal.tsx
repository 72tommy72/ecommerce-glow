import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi } from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { PLACEHOLDER_IMAGE, formatDate } from "../../lib/format";
import type { PageMeta, Post, PostStatus } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

interface Draft {
    postId: string | null;
    title: string;
    excerpt: string;
    content: string;
    status: PostStatus;
    file: File | null;
    preview: string | null;
}

const EMPTY_DRAFT: Draft = {
    postId: null,
    title: "",
    excerpt: "",
    content: "",
    status: "draft",
    file: null,
    preview: null,
};

const STATUS_STYLES: Record<PostStatus, string> = {
    published: "bg-surface-container-highest text-on-surface",
    draft: "bg-tertiary-fixed text-on-tertiary-fixed",
};

export default function AdminJournal() {
    const t = useT();
    const [posts, setPosts] = useState<Post[]>([]);
    const [meta, setMeta] = useState<PageMeta | null>(null);
    const [status, setStatus] = useState({ loading: true, saving: false, error: null as string | null });
    const [draft, setDraft] = useState<Draft | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    const load = () => {
        setStatus((current) => ({ ...current, loading: true }));
        adminApi
            .posts({ limit: 20 })
            .then(({ items, meta: pageMeta }) => {
                setPosts(items);
                setMeta(pageMeta ?? null);
                setStatus({ loading: false, saving: false, error: null });
            })
            .catch((error) =>
                setStatus({ loading: false, saving: false, error: getErrorMessage(error) })
            );
    };

    useEffect(load, []);

    const pickImage = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setDraft((current) =>
            current ? { ...current, file, preview: URL.createObjectURL(file) } : current
        );
    };

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!draft) return;

        setStatus((current) => ({ ...current, saving: true, error: null }));

        const body = new FormData();
        body.append("title", draft.title);
        body.append("content", draft.content);
        body.append("status", draft.status);
        if (draft.excerpt.trim()) body.append("excerpt", draft.excerpt.trim());
        if (draft.file) body.append("coverImage", draft.file);

        try {
            if (draft.postId) await adminApi.updatePost(draft.postId, body);
            else await adminApi.createPost(body);

            setDraft(null);
            load();
        } catch (error) {
            setStatus((current) => ({ ...current, saving: false, error: getErrorMessage(error) }));
        }
    };

    const remove = async (post: Post) => {
        if (!window.confirm(`Delete “${post.title}”? This cannot be undone.`)) return;

        try {
            await adminApi.deletePost(post._id);
            load();
        } catch (error) {
            setStatus((current) => ({ ...current, error: getErrorMessage(error) }));
        }
    };

    return (
        <div className="max-w-max-width mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-stack-md mb-stack-lg border-b border-outline-variant pb-stack-md">
                <div>
                    <h3 className="font-display-lg text-display-lg text-primary tracking-tight">{t("journal")}</h3>
                    <p className="text-secondary mt-1">
                        
                        {t("write_entries_and_decide_when_they_go_live_draft")}
                    </p>
                </div>
                <button
                    className="bg-primary text-on-primary px-6 py-3 font-button-text text-button-text hover:opacity-90 transition-opacity flex items-center gap-2 w-fit"
                    onClick={() => setDraft(EMPTY_DRAFT)}
                    type="button"
                >
                    <Icon className="!text-[18px]" name="add" />
                    
                    {t("new_entry")}
                </button>
            </div>

            {status.loading && <Loading label={t("loading_entries")} />}
            {status.error && !draft && <ErrorState message={status.error} />}

            {!status.loading && (
                <div className="bg-surface-container-lowest border border-outline-variant overflow-hidden">
                    {posts.length === 0 ? (
                        <p className="p-8 text-secondary font-label-micro uppercase tracking-widest">
                            
                            {t("no_entries_yet")}
                        </p>
                    ) : (
                        <table className="w-full text-start border-collapse">
                            <thead>
                                <tr className="bg-surface-container-low border-b border-outline-variant">
                                    {["Cover", "Title", "Status", "Published"].map((header) => (
                                        <th
                                            className="px-6 py-4 font-label-micro text-label-micro text-secondary uppercase tracking-widest"
                                            key={header}
                                        >
                                            {header}
                                        </th>
                                    ))}
                                    <th className="px-6 py-4 font-label-micro text-label-micro text-secondary uppercase tracking-widest text-end">
                                        
                                        {t("actions")}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant">
                                {posts.map((post) => (
                                    <tr className="hover:bg-surface-container-lowest transition-colors group" key={post._id}>
                                        <td className="px-6 py-4">
                                            <div className="w-16 h-12 bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center">
                                                {post.coverImage?.url ? (
                                                    <img
                                                        alt={post.title}
                                                        className="w-full h-full object-cover"
                                                        src={post.coverImage?.url ?? PLACEHOLDER_IMAGE}
                                                    />
                                                ) : (
                                                    <Icon className="text-outline-variant !text-base" name="image" />
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="font-medium text-primary">{post.title}</span>
                                            <p className="font-label-micro text-secondary mt-1 truncate max-w-md">
                                                {post.excerpt}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span
                                                className={`inline-flex px-3 py-1 rounded-full font-label-micro text-[10px] uppercase tracking-wider ${STATUS_STYLES[post.status]}`}
                                            >
                                                {post.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-secondary">
                                            {post.publishedAt ? formatDate(post.publishedAt) : "—"}
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                {post.status === "published" && (
                                                    <Link
                                                        className="p-2 hover:bg-surface-container-high rounded-full transition-colors"
                                                        title={t("view")}
                                                        to={`/journal/${post.slug}`}
                                                    >
                                                        <Icon className="text-secondary" name="visibility" />
                                                    </Link>
                                                )}
                                                <button
                                                    className="p-2 hover:bg-surface-container-high rounded-full transition-colors"
                                                    onClick={() =>
                                                        setDraft({
                                                            postId: post._id,
                                                            title: post.title,
                                                            excerpt: post.excerpt,
                                                            content: post.content,
                                                            status: post.status,
                                                            file: null,
                                                            preview: post.coverImage?.url ?? null,
                                                        })
                                                    }
                                                    title={t("edit")}
                                                    type="button"
                                                >
                                                    <Icon className="text-secondary" name="edit" />
                                                </button>
                                                <button
                                                    className="p-2 hover:bg-error-container hover:text-error rounded-full transition-colors"
                                                    onClick={() => remove(post)}
                                                    title={t("delete")}
                                                    type="button"
                                                >
                                                    <Icon name="delete" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    {meta && posts.length > 0 && (
                        <div className="px-6 py-4 border-t border-outline-variant">
                            <span className="text-xs text-secondary font-label-micro uppercase tracking-widest">
                                {posts.length}  {t("of")} {meta.total}  {t("entries")}
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* Editor */}
            {draft && (
                <>
                    <div
                        className="fixed inset-0 bg-[var(--c-inverse-surface)]/20 z-[60]"
                        onClick={() => setDraft(null)}
                        role="presentation"
                    />
                    <div className="fixed end-0 top-0 h-full w-full max-w-2xl bg-surface-container-lowest border-s border-outline-variant z-[70] flex flex-col">
                        <div className="p-8 border-b border-outline-variant flex justify-between items-center">
                            <h4 className="font-display-md text-[24px] text-primary">
                                {draft.postId ? "Edit entry" : "New entry"}
                            </h4>
                            <button
                                className="text-secondary hover:text-primary"
                                onClick={() => setDraft(null)}
                                type="button"
                            >
                                <Icon name="close" />
                            </button>
                        </div>

                        <form className="flex-1 p-8 space-y-6 overflow-y-auto" id="post-form" onSubmit={save}>
                            <div className="space-y-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase block">
                                    
                                    {t("title")}
                                </label>
                                <input
                                    className="field-box"
                                    maxLength={120}
                                    minLength={3}
                                    onChange={(event) =>
                                        setDraft({ ...draft, title: event.target.value })
                                    }
                                    placeholder={t("on_the_grain_of_european_oak")}
                                    required
                                    type="text"
                                    value={draft.title}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase block">
                                    
                                    {t("excerpt")}
                                </label>
                                <textarea
                                    className="field-box resize-none"
                                    maxLength={300}
                                    onChange={(event) =>
                                        setDraft({ ...draft, excerpt: event.target.value })
                                    }
                                    placeholder={t("left_empty_the_opening_of_the_body_is_used")}
                                    rows={2}
                                    value={draft.excerpt}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase block">
                                    
                                    {t("body")}
                                </label>
                                <textarea
                                    className="field-box resize-none font-body-main leading-relaxed"
                                    minLength={20}
                                    onChange={(event) =>
                                        setDraft({ ...draft, content: event.target.value })
                                    }
                                    placeholder={t("separate_paragraphs_with_a_blank_line")}
                                    required
                                    rows={14}
                                    value={draft.content}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase block">
                                    
                                    {t("cover_image")}
                                </label>
                                <button
                                    className="w-full aspect-[16/9] border-2 border-dashed border-outline-variant flex flex-col items-center justify-center hover:bg-surface-container-low transition-colors overflow-hidden"
                                    onClick={() => fileRef.current?.click()}
                                    type="button"
                                >
                                    {draft.preview ? (
                                        <img alt={t("preview")} className="w-full h-full object-cover" src={draft.preview} />
                                    ) : (
                                        <>
                                            <Icon className="!text-[40px] text-outline-variant mb-2" name="cloud_upload" />
                                            <span className="font-body-main text-secondary">{t("click_to_upload")}</span>
                                        </>
                                    )}
                                </button>
                                <input
                                    accept="image/*"
                                    className="hidden"
                                    onChange={pickImage}
                                    ref={fileRef}
                                    type="file"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="font-label-micro text-label-micro text-secondary uppercase block">
                                    
                                    {t("visibility")}
                                </label>
                                <div className="grid grid-cols-2 gap-4">
                                    {(["draft", "published"] as PostStatus[]).map((value) => (
                                        <button
                                            className={`p-4 text-start transition-all ${
                                                draft.status === value
                                                    ? "border-2 border-primary"
                                                    : "border border-outline-variant hover:border-primary/50"
                                            }`}
                                            key={value}
                                            onClick={() => setDraft({ ...draft, status: value })}
                                            type="button"
                                        >
                                            <span className="font-body-main text-primary block capitalize">
                                                {value}
                                            </span>
                                            <span className="font-label-micro text-label-micro text-secondary">
                                                {value === "draft" ? "Only you can see it" : "Live on the site"}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {status.error && (
                                <p className="font-label-micro text-label-micro uppercase tracking-widest text-on-error-container">
                                    {status.error}
                                </p>
                            )}
                        </form>

                        <div className="p-8 border-t border-outline-variant bg-surface-container-low flex gap-4">
                            <button
                                className="flex-1 border border-outline-variant py-3 font-button-text text-button-text bg-surface-container-lowest hover:bg-surface-container transition-colors"
                                onClick={() => setDraft(null)}
                                type="button"
                            >
                                
                                {t("cancel")}
                            </button>
                            <button
                                className="flex-1 bg-primary text-on-primary py-3 font-button-text text-button-text hover:opacity-90 transition-opacity disabled:opacity-50"
                                disabled={status.saving}
                                form="post-form"
                                type="submit"
                            >
                                {status.saving ? "Saving…" : draft.postId ? "Save" : "Create"}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
