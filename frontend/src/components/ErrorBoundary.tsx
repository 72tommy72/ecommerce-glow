import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
    children: ReactNode;
}

interface State {
    error: Error | null;
}

/**
 * Catches render-time exceptions.
 *
 * Without this, a single thrown component unmounts the whole tree and leaves a
 * blank white page — no message on screen and nothing the visitor can do. React
 * only exposes this through a class component, which is why this one file is
 * not a hook.
 */
export default class ErrorBoundary extends Component<Props, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        console.error("Unhandled render error:", error, info.componentStack);
    }

    private reset = (): void => {
        this.setState({ error: null });
    };

    render(): ReactNode {
        const { error } = this.state;
        if (!error) return this.props.children;
        return <ErrorScreen message={error.message} onReset={this.reset} />;
    }
}

/**
 * The visible half is a function component so it can read the active locale —
 * a class cannot call hooks, and the boundary itself has to stay a class
 * because React exposes error catching no other way.
 */
function ErrorScreen({ message, onReset }: { message: string; onReset: () => void }) {
    const t = useT();

    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-margin bg-surface">
            <div className="text-center space-y-stack-lg max-w-md">
                <span className="font-label-micro text-label-micro uppercase tracking-widest text-secondary">
                    {t("something_broke")}
                </span>

                <h1 className="font-display-md text-display-md text-primary">
                    {t("this_page_stopped_responding")}
                </h1>

                <p className="font-body-main text-body-main text-secondary">
                    {t("the_error_has_been_logged_to_the_browser_console")}
                </p>

                <pre className="text-start font-mono text-[11px] text-secondary bg-surface-container-low border border-outline-variant p-4 overflow-x-auto">
                    {message}
                </pre>

                <div className="flex flex-col md:flex-row gap-stack-md justify-center pt-stack-sm">
                    <button
                        className="px-8 py-4 bg-primary text-on-primary font-button-text text-button-text uppercase tracking-widest hover:opacity-90 transition-opacity"
                        onClick={() => window.location.reload()}
                        type="button"
                    >
                        {t("reload")}
                    </button>
                    <a
                        className="px-8 py-4 border border-outline-variant font-button-text text-button-text uppercase tracking-widest text-primary hover:bg-surface-container-low transition-colors"
                        href="/"
                        onClick={onReset}
                    >
                        {t("back_to_home_2")}
                    </a>
                </div>
            </div>
        </main>
    );
}
