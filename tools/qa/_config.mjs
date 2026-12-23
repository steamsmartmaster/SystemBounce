/**
 * Shared configuration for the SystemBounce QA scripts.
 *
 * Environment overrides:
 *   SB_BASE       preview server URL           (default http://127.0.0.1:4173)
 *   SB_QA_OUT     screenshot output directory  (default <repo>/_qa/out)
 *   CHROME_PATH   Chromium/Chrome executable   (default: common Playwright/Chrome locations)
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const BASE = process.env.SB_BASE ?? "http://127.0.0.1:4173";
export const OUT = process.env.SB_QA_OUT ?? path.join(REPO, "_qa", "out");
fs.mkdirSync(OUT, {recursive: true});

const candidates = [
    process.env.CHROME_PATH,
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    // Playwright's own browser cache (Windows / Linux / macOS)
    ...(() => {
        const home = process.env.USERPROFILE ?? process.env.HOME ?? "";
        const local = process.env.LOCALAPPDATA ?? path.join(home, "AppData", "Local");
        const root = path.join(local, "ms-playwright");
        try {
            return fs.readdirSync(root)
                .filter((d) => d.startsWith("chromium-"))
                .map((d) => path.join(root, d, "chrome-win64", "chrome.exe"));
        } catch {
            return [];
        }
    })(),
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

export const CHROME = candidates.find((p) => { try { return fs.existsSync(p); } catch { return false; } });
if (!CHROME) {
    console.error("No Chromium executable found. Set CHROME_PATH to a Chrome/Chromium binary.");
    process.exit(2);
}
