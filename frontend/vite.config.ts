import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";
import path from "node:path";

/**
 * PostCSS is configured inline on purpose.
 *
 * A standalone postcss.config.* file is resolved by postcss-load-config, which
 * searches `.ts` before `.js` and then demands ts-node to read it. Declaring the
 * plugins here disables that search entirely, so no stray config file — left
 * over from an older copy of the project or otherwise — can hijack the build.
 */
export default defineConfig({
    plugins: [react()],
    css: {
        postcss: {
            plugins: [tailwindcss(), autoprefixer()],
        },
    },
    resolve: {
        alias: { "@": path.resolve("./src") },
    },
    server: { port: 5173 },
});
