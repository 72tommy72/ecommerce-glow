import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../lib/api";
import { getErrorMessage } from "../../lib/errors";
import { PLACEHOLDER_IMAGE, formatDate } from "../../lib/format";
import type { Post } from "../../types/models";
import { ErrorState, Loading } from "../../components/Feedback";
import Icon from "../../components/Icon";
import { useT } from "../../context/LocaleContext";

export default function JournalPost() {
    const t = useT();
    const { slug = "" } = useParams<{ slug: string }>();
    const [state, setState] = useState<{ post: Post | null; loading: boolean; error: string | null }>({
        post: null,
        loading: true,
        error: null,
    });

    useEffect(() => {
        let active = true;
        setState({ post: null, loading: true, error: null });

        api.post(slug)
            .then((post) => {
                if (active) setState({ post, loading: false, error: null });
            })
            .catch((error) => {
                if (active) setState({ post: null, loading: false, error: getErrorMessage(error) });
            });

        return () => {
            active = false;
        };
    }, [slug]);

    if (state.loading) return <Loading label={t("loading_entry")} />;
    if (state.error) return <ErrorState message={state.error} />;

    const { post } = state;
    if (!post) return null;

    // The body is stored as plain text; blank lines separate paragraphs.
    const paragraphs = post.content.split(/\n{2,}/).filter((block) => block.trim());

    return (
        <main className="pt-[120px] pb-section-v-rhythm px-margin max-w-3xl mx-auto">
            <Link
                className="text-secondary hover:text-primary transition-colors flex items-center gap-2 group mb-stack-lg w-fit"
                to="/journal"
            >
                <Icon className="ltr:group-hover:-translate-x-1 rtl:group-hover:translate-x-1 transition-transform" name="arrow_back" />
                
                {t("journal")}
            </Link>

            <header className="mb-section-v-rhythm">
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block mb-stack-md">
                    {post.publishedAt ? formatDate(post.publishedAt) : "Draft"}
                    {post.createdBy?.userName ? ` · ${post.createdBy.userName}` : ""}
                </span>
                <h1 className="font-display-lg text-display-lg text-primary mb-stack-lg">{post.title}</h1>
                <p className="font-body-main text-body-main text-secondary leading-relaxed">
                    {post.excerpt}
                </p>
            </header>

            {post.coverImage?.url && (
                <figure className="mb-section-v-rhythm border border-outline-variant overflow-hidden">
                    <img alt={post.title} className="w-full object-cover" src={post.coverImage?.url ?? PLACEHOLDER_IMAGE} />
                </figure>
            )}

            <article className="space-y-stack-lg">
                {paragraphs.map((paragraph) => (
                    <p
                        className="font-body-main text-body-main text-on-surface leading-loose"
                        key={paragraph.slice(0, 40)}
                    >
                        {paragraph}
                    </p>
                ))}
            </article>

            <footer className="mt-section-v-rhythm border-t border-outline-variant pt-stack-lg flex justify-between items-center">
                <Link
                    className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                    to="/journal"
                >
                    
                    {t("all_entries")}
                </Link>
                <Link
                    className="font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-primary pb-1 hover:opacity-70 transition-opacity"
                    to="/products"
                >
                    
                    {t("shop_the_collection")}
                </Link>
            </footer>
        </main>
    );
}
