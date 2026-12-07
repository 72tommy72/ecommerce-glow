import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { PLACEHOLDER_IMAGE, formatDate } from "../../lib/format";
import type { PageMeta, Post } from "../../types/models";
import { EmptyState, ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

interface State {
    items: Post[];
    meta: PageMeta | null;
    loading: boolean;
    error: string | null;
}

export default function Journal() {
    const t = useT();
    const [state, setState] = useState<State>({ items: [], meta: null, loading: true, error: null });
    const [page, setPage] = useState(1);

    useEffect(() => {
        let active = true;
        setState((current) => ({ ...current, loading: true }));

        api.posts({ page, limit: 9 })
            .then(({ items, meta }) => {
                if (active) setState({ items, meta: meta ?? null, loading: false, error: null });
            })
            .catch((error) => {
                if (active)
                    setState({ items: [], meta: null, loading: false, error: getErrorMessage(error) });
            });

        return () => {
            active = false;
        };
    }, [page]);

    const [lead, ...rest] = state.items;
    const totalPages = state.meta?.totalPages ?? 1;

    return (
        <main className="pt-[120px] pb-section-v-rhythm px-margin max-w-max-width mx-auto">
            <header className="max-w-2xl mb-section-v-rhythm">
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block mb-stack-md">
                    
                    {t("journal")}
                </span>
                <h1 className="font-display-lg text-display-lg text-primary mb-stack-md">
                    
                    {t("notes_on_making")}
                </h1>
                <p className="font-body-main text-body-main text-secondary leading-relaxed">
                    
                    {t("material_studies_workshop_visits_and_the_reasoni")}
                </p>
            </header>

            {state.loading && <Loading label={t("loading_the_journal")} />}
            {state.error && <ErrorState message={state.error} />}

            {!state.loading && !state.error && state.items.length === 0 && (
                <EmptyState
                    description="The first entry is being written. Check back shortly."
                    title={t("nothing_published_yet")}
                />
            )}

            {lead && (
                <Link className="group block border-t border-outline-variant pt-stack-lg" to={`/journal/${lead.slug}`}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter items-center">
                        <div className="editorial-image-container border border-outline-variant">
                            {lead.coverImage?.url && (
                                <img alt={lead.title} className="w-full h-full object-cover" src={lead.coverImage?.url ?? PLACEHOLDER_IMAGE} />
                            )}
                        </div>
                        <div>
                            <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block mb-stack-md">
                                {lead.publishedAt ? formatDate(lead.publishedAt) : "Latest"}
                            </span>
                            <h2 className="font-display-md text-display-md text-primary mb-stack-md">
                                {lead.title}
                            </h2>
                            <p className="font-body-main text-secondary leading-relaxed mb-stack-lg">
                                {lead.excerpt}
                            </p>
                            <span className="font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-primary pb-1 inline-block group-hover:opacity-70 transition-opacity">
                                
                                {t("read_entry")}
                            </span>
                        </div>
                    </div>
                </Link>
            )}

            {rest.length > 0 && (
                <section className="grid grid-cols-1 md:grid-cols-3 gap-x-gutter gap-y-section-v-rhythm mt-section-v-rhythm border-t border-outline-variant pt-section-v-rhythm">
                    {rest.map((post) => (
                        <Link className="group" key={post._id} to={`/journal/${post.slug}`}>
                            <div className="editorial-image-container border border-outline-variant mb-stack-md">
                                {post.coverImage?.url && (
                                    <img
                                        alt={post.title}
                                        className="w-full h-full object-cover"
                                        src={post.coverImage?.url ?? PLACEHOLDER_IMAGE}
                                    />
                                )}
                            </div>
                            <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block mb-2">
                                {post.publishedAt ? formatDate(post.publishedAt) : ""}
                            </span>
                            <h3 className="font-body-main text-primary text-lg mb-2 group-hover:opacity-70 transition-opacity">
                                {post.title}
                            </h3>
                            <p className="font-body-main text-secondary leading-relaxed">{post.excerpt}</p>
                        </Link>
                    ))}
                </section>
            )}

            {totalPages > 1 && (
                <div className="mt-section-v-rhythm flex justify-center items-center gap-4 border-t border-outline-variant pt-stack-lg">
                    <button
                        className="text-secondary hover:text-primary transition-colors disabled:opacity-30"
                        disabled={page <= 1}
                        onClick={() => setPage((current) => current - 1)}
                        type="button"
                    >
                        <Icon name="chevron_left" />
                    </button>
                    <span className="font-label-micro text-label-micro uppercase tracking-widest">
                        {page} / {totalPages}
                    </span>
                    <button
                        className="text-secondary hover:text-primary transition-colors disabled:opacity-30"
                        disabled={page >= totalPages}
                        onClick={() => setPage((current) => current + 1)}
                        type="button"
                    >
                        <Icon name="chevron_right" />
                    </button>
                </div>
            )}
        </main>
    );
}
