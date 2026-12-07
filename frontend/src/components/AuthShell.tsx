import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useT } from "../context/LocaleContext";

interface AuthShellProps {
    title: string;
    subtitle?: string;
    tagline?: string;
    children: ReactNode;
    footer?: ReactNode;
}

/**
 * Split authentication layout: a flat brand panel on the left and a
 * 400px form column on the right, per the exported auth screens.
 */
export default function AuthShell({ title, subtitle, tagline, children, footer }: AuthShellProps) {
    const t = useT();
    return (
        <div className="min-h-screen flex flex-col md:flex-row bg-surface-container-lowest">
            <section className="hidden md:flex md:w-1/2 bg-surface-container items-center justify-center border-e border-outline-variant relative overflow-hidden">
                <div
                    className="absolute inset-0 opacity-[0.04] pointer-events-none"
                    style={{
                        backgroundImage:
                            "linear-gradient(var(--c-primary) 1px, transparent 1px), linear-gradient(90deg, var(--c-primary) 1px, transparent 1px)",
                        backgroundSize: "40px 40px",
                    }}
                />
                <div className="z-10 text-center">
                    <Link className="font-display-lg text-display-lg tracking-tighter text-primary" to="/">
                        
                        {t("studio")}
                    </Link>
                    {tagline && (
                        <p className="font-label-micro text-label-micro uppercase tracking-widest mt-stack-md text-secondary">
                            {tagline}
                        </p>
                    )}
                </div>
            </section>

            <section className="flex-1 flex items-center justify-center px-margin py-section-v-rhythm">
                <div className="w-full max-w-[400px]">
                    <div className="md:hidden mb-stack-lg flex justify-center">
                        <Link className="font-display-md text-display-md text-primary tracking-tighter" to="/">
                            
                            {t("studio")}
                        </Link>
                    </div>

                    <div className="mb-stack-lg">
                        <h2 className="font-display-md text-display-md text-on-surface mb-2">{title}</h2>
                        {subtitle && <p className="text-secondary font-body-main">{subtitle}</p>}
                    </div>

                    {children}

                    {footer && <div className="mt-stack-lg text-center">{footer}</div>}
                </div>
            </section>
        </div>
    );
}
