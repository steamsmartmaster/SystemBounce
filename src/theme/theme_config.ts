/**
 * SystemBounce — theme configuration.
 *
 * This file is the single source of truth for:
 *  - the light / dark semantic token sets ("ink on paper" and "paper on ink"),
 *  - the user-adjustable theme settings and their schema (mirrored into
 *    `public/metadata.json` by `scripts/sync-metadata.mjs`),
 *  - normalisation of values coming back from the LiquidBounce backend,
 *  - applying a resolved token set to the document root as CSS variables.
 *
 * Component styles never hard-code palette colours: they consume the
 * `--sb-*` custom properties written by `applyTheme`. Switching the theme
 * therefore only swaps variables on `<html>`; nothing is re-mounted.
 */
import rawValues from "./theme-values.json";
import {listenAlways} from "../integration/ws";
import {getModuleSettings} from "../integration/rest";
import {intToRgba} from "../integration/util";
import {writable} from "svelte/store";
import type {SpaceSeperatedNamesChangeEvent} from "../integration/events";

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

export type ThemeMode = "light" | "dark" | "auto";
export type ResolvedThemeMode = "light" | "dark";
export type FontScale = "0.85" | "1.0" | "1.15";
export type ComponentRadius = "0" | "2" | "4";

export type ThemeSettingType = "CHOOSE" | "COLOR" | "INT";

export interface ThemeSettingSchema {
    key: string;
    name: string;
    type: ThemeSettingType;
    value: string | number;
    choices?: string[];
    optionLabels?: Record<string, string>;
    range?: {min: number; max: number};
    suffix?: string;
    label: string;
    description: string;
}

/**
 * Semantic tokens. Both palettes expose exactly the same keys; only the
 * values change. `accent` defaults differ per palette — when the user
 * customises the accent, the same colour is used for both palettes.
 */
export interface ThemeTokens {
    bgPrimary: string;
    bgSecondary: string;
    bgInset: string;
    bgRaised: string;
    border: string;
    borderSubtle: string;
    textPrimary: string;
    textMuted: string;
    textInverse: string;
    accent: string;
    accentText: string;
    accentSoft: string;
    danger: string;
    warning: string;
    success: string;
    shadow: string;
    overlay: string;
    selection: string;
    selectionText: string;
}

export interface ThemeSettings {
    themeMode: ThemeMode;
    lightBackground: string;
    lightBorder: string;
    darkBackground: string;
    darkBorder: string;
    accent: string;
    fontScale: FontScale;
    componentRadius: ComponentRadius;
    hudOpacity: number;
}

/* -------------------------------------------------------------------------- */
/*  Token sets — the monochrome order, inverted                                */
/* -------------------------------------------------------------------------- */

/** Warm paper, dark ink. Borders are soft black, never pure #000. */
export const LIGHT_TOKENS: ThemeTokens = {
    bgPrimary: "#f4efe1",
    bgSecondary: "#e7e0ce",
    bgInset: "#dcd4c0",
    bgRaised: "#fbf7ec",
    border: "#2a2823",
    borderSubtle: "#a79f8c",
    textPrimary: "#201e1a",
    textMuted: "#6c6556",
    textInverse: "#f7f2e6",
    accent: "#2b59d9",
    accentText: "#fffdf6",
    accentSoft: "#dbe3fb",
    danger: "#b3261e",
    warning: "#9a6100",
    success: "#2f7a37",
    shadow: "#2a2823",
    overlay: "rgba(20, 19, 17, 0.55)",
    selection: "#2b59d9",
    selectionText: "#fffdf6",
};

/** Deep charcoal, warm off-white type. Borders are mid grey, never pure white. */
export const DARK_TOKENS: ThemeTokens = {
    bgPrimary: "#1c1c1e",
    bgSecondary: "#252528",
    bgInset: "#141416",
    bgRaised: "#2e2e32",
    border: "#8f8a7e",
    borderSubtle: "#4b4a47",
    textPrimary: "#ece6d6",
    textMuted: "#a49e8e",
    textInverse: "#161616",
    accent: "#8fa9ff",
    accentText: "#101322",
    accentSoft: "#2a3350",
    danger: "#ff6f61",
    warning: "#e0b25c",
    success: "#7dca86",
    shadow: "#000000",
    overlay: "rgba(0, 0, 0, 0.65)",
    selection: "#8fa9ff",
    selectionText: "#101322",
};

export const THEME_TOKENS: Record<ResolvedThemeMode, ThemeTokens> = {
    light: LIGHT_TOKENS,
    dark: DARK_TOKENS,
};

/* -------------------------------------------------------------------------- */
/*  Schema & defaults                                                          */
/* -------------------------------------------------------------------------- */

export const themeSchema = rawValues as unknown as ThemeSettingSchema[];

function buildDefaults(): ThemeSettings {
    const defaults: Record<string, string | number> = {};
    for (const setting of themeSchema) {
        defaults[setting.key] = setting.value;
    }
    return defaults as unknown as ThemeSettings;
}

/** Default values for every user-adjustable theme setting. */
export const DEFAULT_THEME_SETTINGS: ThemeSettings = buildDefaults();

export const THEME_SETTING_NAMES: string[] = themeSchema.map(setting => setting.key);

/* -------------------------------------------------------------------------- */
/*  Colour helpers                                                             */
/* -------------------------------------------------------------------------- */

function parseHex(hex: string): {r: number; g: number; b: number; a: number} | null {
    let value = hex.trim().replace(/^#/, "");
    if (value.length === 3 || value.length === 4) {
        value = value
            .split("")
            .map(char => char + char)
            .join("");
    }
    if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value)) {
        return null;
    }
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    const a = value.length === 8 ? parseInt(value.slice(6, 8), 16) : 255;
    return {r, g, b, a};
}

/** Normalises any supported colour representation to `#rrggbb`. */
export function normalizeHex(value: unknown, fallback: string): string {
    if (typeof value === "number" && Number.isFinite(value)) {
        const rgba = intToRgba(value >>> 0);
        return `#${rgba
            .slice(0, 3)
            .map(channel => channel.toString(16).padStart(2, "0"))
            .join("")}`;
    }
    if (typeof value === "string") {
        const parsed = parseHex(value);
        if (parsed) {
            return `#${[parsed.r, parsed.g, parsed.b]
                .map(channel => channel.toString(16).padStart(2, "0"))
                .join("")}`;
        }
    }
    return fallback;
}

/** Converts `#rgb`, `#rrggbb` or `#rrggbbaa` into an unsigned ARGB integer. */
export function hexToArgb(value: string): number {
    const parsed = parseHex(value) ?? parseHex("#000000")!;
    return (
        (((parsed.a & 0xff) << 24) | ((parsed.r & 0xff) << 16) | ((parsed.g & 0xff) << 8) | (parsed.b & 0xff)) >>>
        0
    );
}

/** Converts an ARGB integer (signed or unsigned) into `#rrggbb` (alpha kept only if not opaque). */
export function argbToHex(value: number): string {
    const rgba = intToRgba(value >>> 0);
    const alpha = rgba[3] === 255 ? "" : rgba[3].toString(16).padStart(2, "0");
    return `#${rgba
        .slice(0, 3)
        .map(channel => channel.toString(16).padStart(2, "0"))
        .join("")}${alpha}`;
}

function toRgb(hex: string): {r: number; g: number; b: number} {
    const parsed = parseHex(hex) ?? parseHex("#000000")!;
    return {r: parsed.r, g: parsed.g, b: parsed.b};
}

function rgbToHex(r: number, g: number, b: number): string {
    return `#${[r, g, b]
        .map(channel => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0"))
        .join("")}`;
}

/** Linear sRGB-space blend: `weight` is the share of `right`. */
export function mixHex(left: string, right: string, weight: number): string {
    const a = toRgb(left);
    const b = toRgb(right);
    const w = Math.max(0, Math.min(1, weight));
    return rgbToHex(a.r + (b.r - a.r) * w, a.g + (b.g - a.g) * w, a.b + (b.b - a.b) * w);
}

/** Relative luminance (0 = black, 1 = white), used to detect surface polarity. */
export function luminance(hex: string): number {
    const {r, g, b} = toRgb(hex);
    const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** `rgba(r, g, b, alpha)` string for a hex colour and 0..1 alpha. */
export function hexToRgba(hex: string, alpha: number): string {
    const {r, g, b} = toRgb(hex);
    const a = Math.max(0, Math.min(1, alpha));
    return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

/* -------------------------------------------------------------------------- */
/*  Normalisation & resolution                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Normalises the flat camelCase settings object returned by
 * `GET /api/v1/client/theme/{id}` (or any partial patch) into complete
 * `ThemeSettings`. Unknown or malformed values fall back to defaults.
 */
export function normalizeThemeSettings(raw: Record<string, unknown> | null | undefined): ThemeSettings {
    const defaults = DEFAULT_THEME_SETTINGS;
    if (!raw || typeof raw !== "object") {
        return {...defaults};
    }

    const mode = String(raw.themeMode ?? defaults.themeMode);
    const fontScale = String(raw.fontScale ?? defaults.fontScale);
    const radius = String(raw.componentRadius ?? defaults.componentRadius);
    const opacity = Number(raw.hudOpacity ?? defaults.hudOpacity);

    return {
        themeMode: mode === "light" || mode === "dark" || mode === "auto" ? mode : defaults.themeMode,
        lightBackground: normalizeHex(raw.lightBackground, defaults.lightBackground),
        lightBorder: normalizeHex(raw.lightBorder, defaults.lightBorder),
        darkBackground: normalizeHex(raw.darkBackground, defaults.darkBackground),
        darkBorder: normalizeHex(raw.darkBorder, defaults.darkBorder),
        accent: normalizeHex(raw.accent, defaults.accent),
        fontScale: fontScale === "0.85" || fontScale === "1.0" || fontScale === "1.15" ? fontScale : defaults.fontScale,
        componentRadius:
            radius === "0" || radius === "2" || radius === "4" ? radius : defaults.componentRadius,
        hudOpacity: Number.isFinite(opacity) ? Math.max(0, Math.min(100, Math.round(opacity))) : defaults.hudOpacity,
    };
}

/** Resolves `auto` against the operating system preference. */
export function resolveThemeMode(mode: ThemeMode): ResolvedThemeMode {
    if (mode === "light" || mode === "dark") {
        return mode;
    }
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
        return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return "dark";
}

/**
 * Turns settings into a complete token set for the given resolved mode.
 *
 * Custom backgrounds and borders derive their companion shades so that a
 * user-chosen paper or ink colour still yields a coherent surface hierarchy.
 * If a custom background flips the surface polarity (a dark surface in light
 * mode, or vice versa), typography and semantic colours are taken from the
 * palette matching the actual surface, so contrast is preserved.
 */
export function deriveTokens(settings: ThemeSettings, mode: ResolvedThemeMode): ThemeTokens {
    const base = THEME_TOKENS[mode];
    const customBg = mode === "light" ? settings.lightBackground : settings.darkBackground;
    const customBorder = mode === "light" ? settings.lightBorder : settings.darkBorder;
    const bgOverridden = normalizeHex(customBg, base.bgPrimary) !== base.bgPrimary;
    const borderOverridden = normalizeHex(customBorder, base.border) !== base.border;
    const accentOverridden = normalizeHex(settings.accent, DEFAULT_THEME_SETTINGS.accent) !== DEFAULT_THEME_SETTINGS.accent;

    const tokens: ThemeTokens = {...base};
    const bg = bgOverridden ? normalizeHex(customBg, base.bgPrimary) : base.bgPrimary;
    const darkSurface = luminance(bg) < 0.42;
    const baseIsDark = mode === "dark";
    const flipped = darkSurface !== baseIsDark;
    const surfacePalette = darkSurface ? DARK_TOKENS : LIGHT_TOKENS;

    if (bgOverridden) {
        tokens.bgPrimary = bg;
        if (darkSurface) {
            tokens.bgSecondary = mixHex(bg, "#ffffff", 0.06);
            tokens.bgInset = mixHex(bg, "#000000", 0.3);
            tokens.bgRaised = mixHex(bg, "#ffffff", 0.1);
        } else {
            tokens.bgSecondary = mixHex(bg, "#000000", 0.07);
            tokens.bgInset = mixHex(bg, "#000000", 0.13);
            tokens.bgRaised = mixHex(bg, "#ffffff", 0.62);
        }
    } else {
        tokens.bgPrimary = base.bgPrimary;
    }

    if (flipped) {
        // The surface has crossed polarity; take type and semantic colours
        // from the palette that belongs to this surface.
        tokens.textPrimary = surfacePalette.textPrimary;
        tokens.textMuted = surfacePalette.textMuted;
        tokens.textInverse = surfacePalette.textInverse;
        tokens.shadow = surfacePalette.shadow;
        tokens.overlay = surfacePalette.overlay;
        tokens.danger = surfacePalette.danger;
        tokens.warning = surfacePalette.warning;
        tokens.success = surfacePalette.success;
        tokens.accent = surfacePalette.accent;
        tokens.accentText = surfacePalette.accentText;
        tokens.accentSoft = mixHex(surfacePalette.accent, bg, 0.78);
        tokens.selection = surfacePalette.selection;
        tokens.selectionText = surfacePalette.selectionText;
    }

    if (borderOverridden) {
        tokens.border = customBorder;
    } else if (bgOverridden) {
        tokens.border = surfacePalette.border;
    } else {
        tokens.border = base.border;
    }

    if (borderOverridden) {
        tokens.borderSubtle = darkSurface ? mixHex(tokens.border, bg, 0.58) : mixHex(tokens.border, bg, 0.62);
    } else if (bgOverridden) {
        tokens.borderSubtle = surfacePalette.borderSubtle;
    } else {
        tokens.borderSubtle = base.borderSubtle;
    }

    if (accentOverridden) {
        const accent = normalizeHex(settings.accent, DEFAULT_THEME_SETTINGS.accent);
        tokens.accent = accent;
        tokens.accentText = luminance(accent) > 0.55 ? "#101010" : "#fffdf6";
        tokens.accentSoft = mixHex(accent, bg, 0.78);
        tokens.selection = accent;
        tokens.selectionText = tokens.accentText;
    }

    return tokens;
}

/* -------------------------------------------------------------------------- */
/*  Apply to the document root                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Applies a token set to `<html>` as CSS custom properties. Only variables
 * change; components stay mounted. Called on initial load, on theme-mode
 * changes and whenever a theme setting changes.
 */
export function applyTheme(settings: ThemeSettings, mode: ResolvedThemeMode = resolveThemeMode(settings.themeMode)): ThemeTokens {
    const tokens = deriveTokens(settings, mode);
    const root = document.documentElement;

    root.dataset.sbTheme = mode;
    root.style.colorScheme = mode;

    const opacity = settings.hudOpacity;
    const vars: Record<string, string> = {
        "--sb-bg-primary": tokens.bgPrimary,
        "--sb-bg-secondary": tokens.bgSecondary,
        "--sb-bg-inset": tokens.bgInset,
        "--sb-bg-raised": tokens.bgRaised,
        "--sb-border": tokens.border,
        "--sb-border-subtle": tokens.borderSubtle,
        "--sb-text": tokens.textPrimary,
        "--sb-text-muted": tokens.textMuted,
        "--sb-text-inverse": tokens.textInverse,
        "--sb-accent": tokens.accent,
        "--sb-accent-text": tokens.accentText,
        "--sb-accent-soft": tokens.accentSoft,
        "--sb-danger": tokens.danger,
        "--sb-warning": tokens.warning,
        "--sb-success": tokens.success,
        "--sb-shadow": tokens.shadow,
        "--sb-overlay": tokens.overlay,
        "--sb-selection": tokens.selection,
        "--sb-selection-text": tokens.selectionText,
        "--sb-titlebar-bg": tokens.bgPrimary,
        "--sb-titlebar-text": tokens.textPrimary,
        "--sb-titlebar-stripe": tokens.border,
        "--sb-titlebar-accent": tokens.accent,
        "--sb-radius": `${settings.componentRadius}px`,
        "--sb-font-scale": String(settings.fontScale),
        "--sb-hud-opacity": String(opacity),
        "--sb-hud-bg": hexToRgba(tokens.bgPrimary, opacity / 100),
        "--sb-hud-bg-secondary": hexToRgba(tokens.bgSecondary, opacity / 100),
        "--sb-hud-bg-inset": hexToRgba(tokens.bgInset, opacity / 100),
        "--sb-hud-bg-raised": hexToRgba(tokens.bgRaised, opacity / 100),
    };

    for (const [name, value] of Object.entries(vars)) {
        root.style.setProperty(name, value);
    }

    return tokens;
}

/* -------------------------------------------------------------------------- */
/*  Legacy helpers kept for existing HUD components                            */
/* -------------------------------------------------------------------------- */

export let spaceSeperatedNames = writable(false);

const wordBoundary = /[a-z](?=[A-Z0-9])|[A-Z0-9](?=[A-Z][a-z])/g;

/**
 * Inserts spaces between camel case words, keeping every other character.
 */
export function convertToSpacedString(name: string): string {
    return name.replace(wordBoundary, "$& ");
}

async function updateSpaceSeperatedNames() {
    try {
        const hudSettings = await getModuleSettings("HUD");
        spaceSeperatedNames.set(
            (hudSettings.value.find(n => n.name === "SpaceSeperatedNames")?.value as boolean) ?? true
        );
    } catch (error) {
        console.warn("[SystemBounce] Could not read SpaceSeperatedNames; defaulting to true.", error);
        spaceSeperatedNames.set(true);
    }
}

listenAlways("spaceSeperatedNamesChange", (e: SpaceSeperatedNamesChangeEvent) => {
    spaceSeperatedNames.set(e.value);
});
void updateSpaceSeperatedNames();
