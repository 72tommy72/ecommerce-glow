import { Link } from "react-router-dom";
import { useT } from "../context/LocaleContext";

export default function NotFound() {
    const t = useT();
    return (
        <main className="min-h-[70vh] flex flex-col items-center justify-center p-margin pt-[120px]">
            <div className="text-center space-y-stack-lg max-w-sm">
                <h1 className="font-display-lg text-[120px] leading-none font-extrabold tracking-tighter text-primary opacity-5">
                    404
                </h1>
                <div className="space-y-stack-sm -mt-8">
                    <h2 className="font-display-md text-display-md text-primary">{t("page_not_found")}</h2>
                    <p className="font-body-main text-body-main text-secondary">
                        
                        {t("the_resource_you_are_looking_for_might_have_been")}
                    </p>
                </div>
                <div>
                    <Link
                        className="inline-block font-label-micro text-label-micro uppercase tracking-widest text-primary border-b border-primary pb-1 hover:opacity-70 transition-opacity"
                        to="/"
                    >
                        
                        {t("back_to_home")}
                    </Link>
                </div>
            </div>
        </main>
    );
}
