import { Navigate, useLocation } from "react-router-dom";
import { LEGAL_PAGES } from "../../content/legal";

/** One component serves Terms, Privacy and Shipping — the shape is identical. */
export default function LegalPage() {
    // Registered at /terms, /privacy and /shipping — the path itself is the key,
    // so there is no route parameter to read.
    const { pathname } = useLocation();
    const page = LEGAL_PAGES[pathname.replace(/^\/+|\/+$/g, "")];

    if (!page) return <Navigate replace to="/404" />;

    return (
        <main className="pt-[120px] pb-section-v-rhythm px-margin max-w-3xl mx-auto">
            <header className="mb-section-v-rhythm border-b border-outline-variant pb-stack-lg">
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block mb-stack-sm">
                    {page.updated}
                </span>
                <h1 className="font-display-lg text-display-lg text-primary mb-stack-md">{page.title}</h1>
                <p className="font-body-main text-body-main text-secondary leading-relaxed">{page.intro}</p>
            </header>

            <div className="space-y-section-v-rhythm">
                {page.sections.map((section, index) => (
                    <section key={section.heading}>
                        <div className="flex items-baseline gap-stack-md mb-stack-md">
                            <span className="font-label-micro text-label-micro text-secondary">
                                {String(index + 1).padStart(2, "0")}
                            </span>
                            <h2 className="font-display-md text-display-md text-primary">{section.heading}</h2>
                        </div>

                        <div className="space-y-stack-md ps-0 md:ps-10">
                            {section.body.map((paragraph) => (
                                <p
                                    className="font-body-main text-body-main text-secondary leading-relaxed"
                                    key={paragraph.slice(0, 40)}
                                >
                                    {paragraph}
                                </p>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </main>
    );
}
