import { Link } from "react-router-dom";
import { useT } from "../../context/LocaleContext";

const PRINCIPLES = [
    {
        title: "material_honesty",
        body: "Oak stays oak. Steel is left to patina. Nothing is finished to imitate something it is not.",
    },
    {
        title: "fewer_better",
        body: "A small catalogue, revised slowly. A piece earns its place by being useful for a long time.",
    },
    {
        title: "made_to_be_repaired",
        body: "Joints that can be opened, parts that can be replaced. An object that cannot be mended is a disposable one.",
    },
];

export default function About() {
    const t = useT();
    return (
        <main className="pt-[120px] pb-section-v-rhythm px-margin max-w-max-width mx-auto">
            <header className="max-w-2xl mb-section-v-rhythm">
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary block mb-stack-md">
                    
                    {t("our_story")}
                </span>
                <h1 className="font-display-lg text-display-lg text-primary mb-stack-lg">
                    
                    {t("objects_that_stay")}
                </h1>
                <p className="font-body-main text-body-main text-secondary leading-relaxed">
                    
                    {t("studio_began_with_a_narrow_question_what_does_a")}
                </p>
            </header>

            <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter border-t border-outline-variant pt-section-v-rhythm">
                {PRINCIPLES.map((principle, index) => (
                    <article key={t(principle.title)}>
                        <span className="font-label-micro text-label-micro text-secondary block mb-stack-md">
                            {String(index + 1).padStart(2, "0")}
                        </span>
                        <h2 className="font-display-md text-display-md text-primary mb-stack-sm">
                            {t(principle.title)}
                        </h2>
                        <p className="font-body-main text-secondary leading-relaxed">{principle.body}</p>
                    </article>
                ))}
            </section>

            <section className="mt-section-v-rhythm border-t border-outline-variant pt-section-v-rhythm flex flex-col md:flex-row md:items-end justify-between gap-stack-lg">
                <p className="font-body-main text-body-main text-secondary max-w-lg leading-relaxed">
                    
                    {t("everything_is_photographed_as_it_arrives_without")}
                </p>
                <div className="flex gap-stack-lg">
                    <Link
                        className="font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-primary pb-1 hover:opacity-70 transition-opacity"
                        to="/products"
                    >
                        
                        {t("view_the_collection")}
                    </Link>
                    <Link
                        className="font-label-micro text-label-micro uppercase tracking-widest text-secondary hover:text-primary transition-colors"
                        to="/contact"
                    >
                        
                        {t("get_in_touch")}
                    </Link>
                </div>
            </section>
        </main>
    );
}
