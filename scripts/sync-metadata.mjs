#!/usr/bin/env node
/**
 * SystemBounce — metadata generator.
 *
 * `public/metadata.json` is generated from two sources of truth:
 *   - `src/theme/theme-values.json`  → `values` (the theme settings shown in
 *     LiquidBounce's native settings panel and persisted in the HUD module)
 *   - `public/components/*.json`     → `components`
 *
 * Run automatically via `predev` / `prebuild` / `precheck`.
 */
import {readFileSync, readdirSync, writeFileSync, existsSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Some upstream component JSON files carry a UTF-8 BOM; strip it before parsing. */
function readJson(path) {
    return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
}
const valuesPath = join(root, "src/theme/theme-values.json");
const componentsDir = join(root, "public/components");
const metadataPath = join(root, "public/metadata.json");

const THEME_ID = "systembounce";
const THEME_NAME = "SystemBounce";
const VERSION = "1.0.0";
const AUTHORS = ["SystemBounce Contributors"];

const SCREENS = [
    "clickgui",
    "title",
    "proxymanager",
    "multiplayer",
    "altmanager",
    "customize",
    "singleplayer",
];

const OVERLAYS = [
    "basicmenu",
    "hud",
    "inventory",
    "container",
    "connecting",
    "disconnected",
    "browser",
];

const FONTS = ["ChicagoFLF.ttf", "Monaco.ttf", "ChiKareGo2.ttf", "FindersKeepers.ttf"];

const PREFERRED_COMPONENT_ORDER = [
    "Watermark",
    "TabGui",
    "ArrayList",
    "TargetHud",
    "ArmorItems",
    "Minimap",
    "BlockCounter",
    "Hotbar",
    "Inventory",
    "Text",
    "Image",
    "Notifications",
    "Scoreboard",
    "InventoryStatistics",
    "CraftingInventory",
    "EnderChestInventory",
    "Effects",
    "Keystrokes",
    "Taco",
    "KeyBinds",
    "ClosedCaptions",
];

function hexToArgb(hex) {
    const clean = String(hex).trim().replace(/^#/, "");
    const expanded =
        clean.length === 3 || clean.length === 4
            ? clean
                  .split("")
                  .map(c => c + c)
                  .join("")
            : clean;
    if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(expanded)) {
        throw new Error(`Invalid colour in theme-values.json: ${hex}`);
    }
    const rgb = parseInt(expanded.slice(0, 6), 16);
    const alpha = expanded.length === 8 ? parseInt(expanded.slice(6, 8), 16) : 0xff;
    return (((alpha << 24) | rgb) >>> 0);
}

function buildValues() {
    const schema = readJson(valuesPath);
    return schema.map(setting => {
        const entry = {
            type: setting.type,
            name: setting.name,
            value: setting.type === "COLOR" ? hexToArgb(setting.value) : setting.value,
        };
        if (setting.choices) entry.choices = setting.choices;
        if (setting.range) entry.range = setting.range;
        if (setting.suffix) entry.suffix = setting.suffix;
        return entry;
    });
}

function buildComponents() {
    const files = readdirSync(componentsDir).filter(file => file.endsWith(".json"));
    const entries = files.map(file => {
        const json = readJson(join(componentsDir, file));
        if (!json.name) {
            throw new Error(`Component ${file} has no name`);
        }
        return {name: json.name, file};
    });

    for (const expected of ["Minimap", "TargetHud", "ArmorItems", "Hotbar", "Inventory", "Text", "Image", "Watermark", "ArrayList", "BlockCounter"]) {
        if (!entries.some(entry => entry.name === expected)) {
            throw new Error(`Required component "${expected}" is missing from public/components/`);
        }
    }

    const preferred = PREFERRED_COMPONENT_ORDER.filter(name => entries.some(entry => entry.name === name));
    const rest = entries
        .map(entry => entry.name)
        .filter(name => !preferred.includes(name))
        .sort((a, b) => a.localeCompare(b));
    return [...preferred, ...rest];
}

function buildMetadata() {
    const existing = existsSync(metadataPath) ? readJson(metadataPath) : {};
    const values = buildValues();
    const components = buildComponents();

    const metadata = {
        id: THEME_ID,
        name: THEME_NAME,
        version: VERSION,
        authors: AUTHORS,
        splash: {
            animation: "splash/animation.json",
            background: "#1c1c1e",
            text: "#ece6d6",
            accent: "#8fa9ff",
        },
        colors: {
            Accent: "#2b59d9",
            Tint: "#f4efe1",
        },
        screens: SCREENS,
        overlays: OVERLAYS,
        components,
        fonts: FONTS,
        nativeFont: "Monaco Regular",
        backgrounds: existing.backgrounds ?? [{name: "background", types: ["frag", "png"]}],
        values,
    };

    for (const font of FONTS) {
        if (!existsSync(join(root, "public/fonts", font))) {
            throw new Error(`Font public/fonts/${font} is missing (listed in metadata.fonts).`);
        }
    }

    writeFileSync(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`);
    console.log(`[sync-metadata] ${THEME_ID} v${VERSION}: ${components.length} components, ${values.length} values, ${FONTS.length} fonts.`);
    return metadata;
}

const metadata = buildMetadata();

// Keep the default app title in sync with the theme name.
const indexHtmlPath = join(root, "index.html");
if (existsSync(indexHtmlPath)) {
    const html = readFileSync(indexHtmlPath, "utf8");
    const next = html.replace(/<title>[^<]*<\/title>/, `<title>${metadata.name}</title>`);
    if (next !== html) {
        writeFileSync(indexHtmlPath, next);
    }
}
