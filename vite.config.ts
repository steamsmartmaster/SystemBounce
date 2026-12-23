import {defineConfig} from 'vite'
import {svelte} from '@sveltejs/vite-plugin-svelte'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [svelte()],
    base: "",
    // The theme runs inside LiquidBounce's Chromium/CEF shell, so a modern
    // target is safe. We keep the output unminified on purpose: Vite's
    // esbuild chunk pass (minify/target lowering) writes the full bundle to
    // an OS temp file, which some Windows antivirus filters lock before
    // esbuild can clean it up, making `npm run build` fail with
    // "remove …: Access is denied". Skipping that pass keeps the build
    // deterministic on every machine; the unminified bundle is ~1.5 MB
    // (~336 kB gzip) and loads locally, so there is no runtime cost.
    build: {
        target: "esnext",
        minify: false
    },
    css: {
        preprocessorOptions: {
            scss: {
                api: "modern"
            }
        }
    }
})
