#!/usr/bin/env node
/**
 * SystemBounce — delivery audit.
 *
 * A dependency-free, deterministic check of the acceptance criteria that can
 * be verified statically:
 *   1. metadata identity, fonts, values and HUD component registry,
 *   2. theme token parity (light/dark) and required tokens/defaults,
 *   3. per-component setting schema coverage (the customisation contract),
 *   4. no raw colour literals in Svelte/SCSS outside documented data tables,
 *   5. no CSS framework / React / Vue dependencies,
 *   6. a built dist/ that carries the same metadata and fonts.
 *
 * Run with `npm run audit` (after `npm run build` for the dist checks).
 */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, "");
const exists = (p) => fs.existsSync(path.join(ROOT, p));

let failed = 0;
let passed = 0;
const ok = (label, detail = "") => { passed++; console.log(`  \x1b[32m✓\x1b[0m ${label}${detail ? ` — ${detail}` : ""}`); };
const fail = (label, detail = "") => { failed++; console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? ` — ${detail}` : ""}`); };
const section = (title) => console.log(`\n\x1b[1m${title}\x1b[0m`);
const check = (cond, label, detail = "") => (cond ? ok(label, detail) : fail(label, detail));

/* ------------------------------------------------------------------ */
section("1 · Metadata & registry");
/* ------------------------------------------------------------------ */
const meta = JSON.parse(read("public/metadata.json"));
const values = JSON.parse(read("src/theme/theme-values.json"));

check(meta.id === "systembounce", "metadata.id", meta.id);
check(meta.name === "SystemBounce", "metadata.name", meta.name);
check(/^\d+\.\d+\.\d+$/.test(meta.version), "metadata.version", meta.version);
check(Array.isArray(meta.authors) && meta.authors.length > 0, "metadata.authors", (meta.authors ?? []).join(", "));
check(meta.nativeFont === "Monaco Regular", "nativeFont names the AWT face", meta.nativeFont);

for (const font of meta.fonts ?? []) {
    check(exists(`public/fonts/${font}`), `font shipped: ${font}`);
}
for (const font of ["ChicagoFLF.ttf", "Monaco.ttf", "ChiKareGo2.ttf", "FindersKeepers.ttf"]) {
    check(meta.fonts?.includes(font), `metadata.fonts lists ${font}`);
}
check(exists("public/fonts/SYSTEMCSS-LICENSE.txt"), "system.css MIT attribution shipped");

const EXPECTED_COMPONENTS = [
    "Watermark", "TabGui", "ArrayList", "TargetHud", "ArmorItems", "Minimap",
    "BlockCounter", "Hotbar", "Inventory", "Text", "Image", "Notifications",
    "Scoreboard", "InventoryStatistics", "CraftingInventory", "EnderChestInventory",
    "Effects", "Keystrokes", "Taco", "KeyBinds", "ClosedCaptions",
];
const missingMeta = EXPECTED_COMPONENTS.filter((c) => !meta.components?.includes(c));
const extraMeta = (meta.components ?? []).filter((c) => !EXPECTED_COMPONENTS.includes(c));
check(missingMeta.length === 0 && extraMeta.length === 0, "all 21 built-in HUD components registered", missingMeta.length ? `missing: ${missingMeta}` : extraMeta.length ? `unexpected: ${extraMeta}` : "21/21");

const hudSource = read("src/routes/hud/Hud.svelte");
const notInHud = EXPECTED_COMPONENTS.filter((c) => !hudSource.includes(`"${c}"`));
check(notInHud.length === 0, "Hud.svelte dispatches every registered component", notInHud.length ? `missing: ${notInHud}` : "21/21");

const componentFiles = fs.readdirSync(path.join(ROOT, "public/components")).filter((f) => f.endsWith(".json"));
check(componentFiles.length === EXPECTED_COMPONENTS.length, "component JSON count", `${componentFiles.length}`);

/* ------------------------------------------------------------------ */
section("2 · Theme settings, schema & token parity");
/* ------------------------------------------------------------------ */
const EXPECTED_KEYS = ["themeMode", "lightBackground", "lightBorder", "darkBackground", "darkBorder", "accent", "fontScale", "componentRadius", "hudOpacity"];
check(JSON.stringify(values.map((v) => v.key)) === JSON.stringify(EXPECTED_KEYS), "theme-values.json has the 9 customisation keys", values.map((v) => v.key).join(", "));
check(JSON.stringify(meta.values?.map((v) => v.name)) === JSON.stringify(values.map((v) => v.name)), "metadata.values mirrors theme-values.json names");

const hexToArgb = (hex) => {
    const h = hex.replace("#", "");
    return parseInt(h.length === 6 ? `ff${h}` : h, 16);
};
let valuesMatch = true;
for (const [i, v] of values.entries()) {
    const m = meta.values?.[i];
    if (!m || m.type !== v.type || m.name !== v.name) { valuesMatch = false; break; }
    if (v.type === "COLOR") { if (m.value !== hexToArgb(v.value)) { valuesMatch = false; break; } }
    else if (m.value !== v.value) { valuesMatch = false; break; }
}
check(valuesMatch, "metadata.values matches theme-values.json (COLOR converted to ARGB)");
const byKey = Object.fromEntries(values.map((v) => [v.key, v]));
check(byKey.componentRadius?.value === "0", "default component radius", "0 px");
check(byKey.fontScale?.value === "1.0", "default font scale", "1.0×");
check(byKey.hudOpacity?.value === 90, "default HUD opacity", "90%");
check(byKey.themeMode?.value === "auto", "default theme mode", "auto");
check(byKey.componentRadius?.choices?.join(",") === "0,2,4", "radius choices", byKey.componentRadius.choices.join(" / "));
check(byKey.fontScale?.choices?.join(",") === "0.85,1.0,1.15", "font scale choices", byKey.fontScale.choices.join(" / "));
check(byKey.hudOpacity?.range?.min === 0 && byKey.hudOpacity?.range?.max === 100, "opacity range", "0–100");

const themeSrc = read("src/theme/theme_config.ts");
const lightBlock = themeSrc.slice(themeSrc.indexOf("export const LIGHT_TOKENS"), themeSrc.indexOf("export const DARK_TOKENS"));
const darkBlock = themeSrc.slice(themeSrc.indexOf("export const DARK_TOKENS"), themeSrc.indexOf("export const THEME_TOKENS"));
const keysOf = (block) => [...block.matchAll(/^\s{4}([a-zA-Z0-9_]+):/gm)].map((m) => m[1]).sort();
const lightKeys = keysOf(lightBlock);
const darkKeys = keysOf(darkBlock);
const requiredTokens = ["bgPrimary", "bgSecondary", "border", "borderSubtle", "textPrimary", "textMuted", "accent", "danger"];
check(lightKeys.length >= 16 && JSON.stringify(lightKeys) === JSON.stringify(darkKeys), "light/dark token sets are in one-to-one parity", `${lightKeys.length} tokens each`);
const missingTokens = requiredTokens.filter((t) => !lightKeys.includes(t));
check(missingTokens.length === 0, "required semantic tokens present", missingTokens.length ? `missing: ${missingTokens}` : requiredTokens.join(", "));
for (const fn of ["applyTheme", "normalizeThemeSettings", "resolveThemeMode", "deriveTokens"]) {
    check(themeSrc.includes(`export function ${fn}`), `theme_config exports ${fn}()`);
}
check(themeSrc.includes("--sb-bg-primary") && themeSrc.includes("--sb-border") && themeSrc.includes("--sb-accent"), "applyTheme writes --sb-* custom properties");
const storeSrc = read("src/theme/theme_store.ts");
check(storeSrc.includes("getTheme") && storeSrc.includes('"valueChanged"'), "theme channel uses REST + valueChanged events");
check(!themeSrc.includes("setInterval") && !storeSrc.includes("setInterval"), "theme store does not poll");

/* ------------------------------------------------------------------ */
section("3 · HUD component settings contract");
/* ------------------------------------------------------------------ */
const REQUIRED = {
    ArrayList: ["Background", "Border", "TextColor", "Order", "ShowTags"],
    TargetHud: ["Background", "Border", "HealthColor", "TextColor", "Radius"],
    ArmorItems: ["Background", "SlotBackground", "Border", "DurabilityColor"],
    Minimap: ["MapBackground", "Border", "EntityDot", "CompassColor", "ClockColor", "ShowEntities", "ShowCompass", "ShowClock"],
    BlockCounter: ["Background", "Border", "TextColor"],
    Hotbar: ["Background", "Border", "SelectedBorder", "BackgroundOpacity"],
    Inventory: ["Background", "Border", "SlotBackground", "SlotDivider"],
    Text: ["Size", "Color", "Background", "Border", "Align"],
    Image: ["Background", "Border", "Scale"],
    Watermark: ["TextColor", "Background", "Border", "Font"],
};
let schemaOk = true;
const notes = [];
for (const name of EXPECTED_COMPONENTS) {
    const file = `public/components/${name.toLowerCase()}.json`;
    if (!exists(file)) { fail(`${name}: ${file}`, "missing"); schemaOk = false; continue; }
    let json;
    try { json = JSON.parse(read(file)); } catch (e) { fail(`${name}: invalid JSON`, e.message); schemaOk = false; continue; }
    const list = json.values ?? [];
    const names = list.map((v) => v.name);
    const dupes = names.filter((n, i) => names.indexOf(n) !== i);
    const bad = [];
    if (json.name !== name) bad.push(`name=${json.name}`);
    if (dupes.length) bad.push(`duplicate settings ${dupes}`);
    if (!names.includes("Radius")) bad.push("no Radius");
    if (!names.includes("DoubleBorder")) bad.push("no DoubleBorder");
    for (const req of REQUIRED[name] ?? []) if (!names.includes(req)) bad.push(`missing ${req}`);
    for (const v of list) {
        if (v.type === "COLOR" && !Number.isInteger(v.value)) bad.push(`${v.name} not ARGB int`);
        if (v.type === "CHOOSE" && !(v.choices ?? []).includes(v.value)) bad.push(`${v.name} value not in choices`);
        if (v.type === "INT" && typeof v.value !== "number") bad.push(`${v.name} not int`);
        if (!v.name || !v.type) bad.push("unnamed setting");
    }
    const radius = list.find((v) => v.name === "Radius");
    if (radius && radius.choices?.join(",") !== "Theme,0,2,4") bad.push("Radius choices");
    if (bad.length) { fail(`${name} schema`, bad.join("; ")); schemaOk = false; }
    else notes.push(`${name}(${list.length})`);
}
check(schemaOk, "all 21 component schemas valid", notes.join(" ").slice(0, 160) + "…");
check(exists("src/routes/hud/elements/minimap/Minimap.svelte"), "Minimap implementation present");
check(exists("src/theme/component_style.ts"), "componentStyle override bridge present");

/* Every themed root must consume both the background and border override vars. */
const ROOTS = [
    "Watermark", "tabgui/TabGui", "ArrayList", "targethud/TargetHud", "ArmorItems", "minimap/Minimap",
    "BlockCounter", "hotbar/HotBar", "inventory/GenericPlayerInventory", "inventory/InventoryStatistics",
    "Text", "Image", "notifications/Notification", "Scoreboard", "Effects", "keystrokes/Keystrokes", "taco/Taco",
    "KeyBinds", "ClosedCaptions",
];
const badRoots = ROOTS.filter((r) => {
    const p = `src/routes/hud/elements/${r}.svelte`;
    if (!exists(p)) return true;
    const s = read(p);
    return !s.includes("--sb-comp-bg") || !s.includes("--sb-comp-border");
});
check(badRoots.length === 0, "themed roots consume --sb-comp-bg / --sb-comp-border", badRoots.length ? badRoots.join(", ") : `${ROOTS.length} roots`);

/* ------------------------------------------------------------------ */
section("4 · No hard-coded palette colours in component styles");
/* ------------------------------------------------------------------ */
/* Files where a colour literal is data, not styling:
 *   TextComponent / Scoreboard / HotBar  → Minecraft chat colour tables mapped to tokens
 *   ThemeTab                             → palette values shown in the settings documentation copy
 *   DraggableComponent                   → the HTML entity `&#215;` (×) matches the 3-digit hex pattern
 *   connectors / HUD data files          → Minecraft item/entity colours, not CSS
 */
const ALLOWED = new Map([
    ["src/routes/menu/common/TextComponent.svelte", "Minecraft chat palette data (mapped to tokens when adaptNeutrals)"],
    ["src/routes/hud/elements/Scoreboard.svelte", "Minecraft chat palette → token map"],
    ["src/routes/hud/elements/hotbar/HotBar.svelte", "Minecraft chat palette → token map"],
    ["src/routes/clickgui/tabs/theme/ThemeTab.svelte", "palette values in documentation copy"],
    ["src/routes/hud/elements/DraggableComponent.svelte", "HTML entity &#215; matches hex pattern"],
]);
const RAW = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g;
function walk(dir, out = []) {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true})) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel, out);
        else if (/\.(svelte|scss)$/.test(entry.name)) out.push(rel);
    }
    return out;
}
let rawHits = 0;
const unexpected = [];
const allowedHits = [];
for (const file of walk("src")) {
    const lines = read(file).split(/\r?\n/);
    const hits = [];
    lines.forEach((line, i) => {
        const m = line.match(RAW);
        if (m && !/^\s*\/\//.test(line)) hits.push(`L${i + 1}: ${line.trim().slice(0, 110)}`);
    });
    if (!hits.length) continue;
    rawHits += hits.length;
    if (ALLOWED.has(file)) allowedHits.push(`${file} ×${hits.length}`);
    else unexpected.push(`${file}\n      ${hits.join("\n      ")}`);
}
check(unexpected.length === 0, "no raw colour literals outside documented data tables", unexpected.length ? `\n    ${unexpected.join("\n    ")}` : `${rawHits} hits, all in allowlisted files`);
console.log(`    allowlisted: ${allowedHits.join("; ") || "none"}`);
check(!fs.readFileSync(path.join(ROOT, "src/colors.scss"), "utf8").match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/), "colors.scss bridge contains no literal palette values");

// LiquidBounce renders the theme in a transparent CEF window above the game.
// If html/body/#app ever paint a background, the world, the native pause/chat
// screens and DisconnectedScreen disappear behind the overlay. This bit us once
// in the real client, so keep it pinned in the audit.
function rootPaintsBackground(text) {
    const rules = [...text.matchAll(/(?:^|[},])\s*(?:html|body|#app)\b[^{}]*\{([^}]*)\}/gi)];
    return rules.some((m) => {
        const decls = [...m[1].matchAll(/background(?:-color)?\s*:\s*([^;}]+)/gi)];
        return decls.some((d) => !/^\s*transparent\b/i.test(d[1]));
    });
}
check(!rootPaintsBackground(read("index.html")), "index.html never paints html/body/#app (CEF overlay stays transparent)", "transparent only");
check(!rootPaintsBackground(read("src/app.scss")), "app.scss never paints html/body/#app", "transparent only");
check(/html,\s*body\s*\{[^}]*background\s*:\s*transparent/i.test(read("index.html")), "index.html explicitly declares the document transparent", "html, body → transparent");

/* ------------------------------------------------------------------ */
section("5 · Framework & dependency policy");
/* ------------------------------------------------------------------ */
const pkg = JSON.parse(read("package.json"));
const allDeps = {...pkg.dependencies, ...pkg.devDependencies};
const forbidden = ["tailwindcss", "bootstrap", "react", "react-dom", "vue", "bulma", "foundation-sites", "antd", "@mui/material"];
const foundForbidden = forbidden.filter((d) => d in allDeps);
check(foundForbidden.length === 0, "no forbidden CSS/UI frameworks", foundForbidden.join(", ") || "clean");
check("svelte" in allDeps, "Svelte is the UI framework", `svelte ${allDeps.svelte}`);
check(pkg.scripts?.build === "vite build", "npm run build → vite build");
check(pkg.scripts?.dev === "vite", "npm run dev → vite");
check(pkg.scripts?.check?.includes("svelte-check"), "npm run check → svelte-check");

/* ------------------------------------------------------------------ */
section("6 · Built dist/");
/* ------------------------------------------------------------------ */
if (!exists("dist/index.html")) {
    fail("dist/index.html", "run `npm run build` first");
} else {
    ok("dist/index.html present");
    const distMeta = exists("dist/metadata.json") ? JSON.parse(read("dist/metadata.json")) : null;
    check(distMeta?.id === "systembounce" && distMeta?.name === "SystemBounce", "dist/metadata.json carries the theme identity", distMeta?.id ?? "missing");
    check(JSON.stringify(distMeta?.values) === JSON.stringify(meta.values), "dist metadata values are current");
    check(EXPECTED_COMPONENTS.every((c) => exists(`dist/components/${c.toLowerCase()}.json`)), "dist ships all 21 component JSONs");
    for (const font of meta.fonts ?? []) check(exists(`dist/fonts/${font}`), `dist ships font ${font}`);
    const distFonts = fs.readdirSync(path.join(ROOT, "dist/fonts")).sort();
    check(!distFonts.some((f) => /^Inter-/i.test(f)), "dist carries no unused Inter fonts", `${distFonts.length} font files: ${distFonts.join(", ")}`);
    const assets = fs.readdirSync(path.join(ROOT, "dist/assets"));
    check(assets.some((f) => /^index-.*\.js$/.test(f)) && assets.some((f) => /^index-.*\.css$/.test(f)), "dist has compiled JS + CSS bundles", assets.join(", "));
    const html = read("dist/index.html");
    check(html.includes("data-sb-theme") && html.includes("Monaco"), "dist/index.html includes first-paint theme fallback");
}

/* ------------------------------------------------------------------ */
console.log(`\n${failed === 0 ? "\x1b[32m" : "\x1b[31m"}Audit: ${passed} passed, ${failed} failed\x1b[0m`);
process.exit(failed === 0 ? 0 : 1);
