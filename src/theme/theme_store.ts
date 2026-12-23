/**
 * SystemBounce — live theme store and backend synchronisation.
 *
 * Read path:  `GET /api/v1/client/theme/{id}` returns a read-only snapshot of
 *             the theme, with all settings flattened to camelCase keys
 *             (`themeMode`, `lightBackground`, ..., `hudOpacity`).
 * Write path: theme values live in the HUD module's `Themes` group, so the
 *             only way to persist them is to fetch the full HUD settings
 *             tree, update the matching leaves and PUT it back.
 *
 * `metadata.values` registers `ValueChangedEvent`-emitting values, so when
 * the user edits the same values in the native HUD settings panel we receive
 * `valueChanged` over the WebSocket and re-read the theme snapshot.
 */
import {get, writable} from "svelte/store";
import {
    applyTheme,
    DEFAULT_THEME_SETTINGS,
    hexToArgb,
    normalizeThemeSettings,
    resolveThemeMode,
    THEME_SETTING_NAMES,
    type ResolvedThemeMode,
    type ThemeSettings,
} from "./theme_config";
import {getMetadata, getModuleSettings, getTheme, setModuleSettings} from "../integration/rest";
import {listenAlways} from "../integration/ws";
import type {ConfigurableSetting} from "../integration/types";

export const themeSettings = writable<ThemeSettings>({...DEFAULT_THEME_SETTINGS});
export const resolvedThemeMode = writable<ResolvedThemeMode>("light");
export const themeReady = writable(false);
export const themeSyncError = writable<string | null>(null);

const COLOR_KEYS = new Set(["lightBackground", "lightBorder", "darkBackground", "darkBorder", "accent"]);
const TRACKED_SERVER_NAMES = new Set([
    "ThemeMode",
    "LightBackground",
    "LightBorder",
    "DarkBackground",
    "DarkBorder",
    "Accent",
    "FontScale",
    "ComponentRadius",
    "HudOpacity",
]);

let initialized = false;
let themeId = "systembounce";
let mediaQuery: MediaQueryList | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncing = false;

function applyCurrent(settings: ThemeSettings): void {
    const mode = resolveThemeMode(settings.themeMode);
    resolvedThemeMode.set(mode);
    applyTheme(settings, mode);
}

function setSettings(settings: ThemeSettings): void {
    themeSettings.set(settings);
    applyCurrent(settings);
}

/** Pulls the latest snapshot from the backend and applies it. */
async function refreshFromServer(): Promise<void> {
    if (syncing) {
        return;
    }
    syncing = true;
    try {
        const theme = await getTheme(themeId);
        const next = normalizeThemeSettings((theme?.settings ?? {}) as Record<string, unknown>);
        setSettings(next);
        themeSyncError.set(null);
        themeReady.set(true);
    } catch (error) {
        console.warn("[SystemBounce] Could not read theme settings from LiquidBounce; keeping current values.", error);
        themeSyncError.set(error instanceof Error ? error.message : String(error));
    } finally {
        syncing = false;
    }
}

function scheduleRefresh(): void {
    if (syncTimer) {
        clearTimeout(syncTimer);
    }
    syncTimer = setTimeout(() => {
        syncTimer = null;
        void refreshFromServer();
    }, 90);
}

/**
 * Resolves the theme group inside the HUD settings tree. The group is named
 * after the theme id in PascalCase (`Systembounce`) but we identify it by its
 * `ThemeMode` leaf so a rename can never break persistence.
 */
function findThemeGroup(hud: ConfigurableSetting): any | null {
    const themes = hud.value?.find(entry => entry.name === "Themes");
    if (!themes || !Array.isArray(themes.value)) {
        return null;
    }
    return (
        themes.value.find((group: any) => Array.isArray(group?.value) && group.value.some((leaf: any) => leaf?.name === "ThemeMode")) ??
        themes.value.find((group: any) => typeof group?.name === "string" && group.name.toLowerCase() === themeId.toLowerCase()) ??
        null
    );
}

function snakeToCamelCase(value: string): string {
    return value.replace(/([a-z0-9])([A-Z])/g, "$1$2");
}

async function persistThemeSettings(patch: Partial<ThemeSettings>): Promise<void> {
    const hud = (await getModuleSettings("HUD")) as unknown as ConfigurableSetting;
    const group = findThemeGroup(hud);
    if (!group) {
        throw new Error("HUD theme settings are not available yet. Reload the theme or enable the HUD module first.");
    }

    for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) {
            continue;
        }
        const leaf = (group.value as any[]).find(
            entry =>
                typeof entry?.name === "string" &&
                (entry.name.toLowerCase() === key.toLowerCase() || entry.name.toLowerCase() === key.toLowerCase().replace(/_/g, ""))
        );
        if (!leaf) {
            continue;
        }
        if (COLOR_KEYS.has(key)) {
            // HUD settings deserialize Color4b from a signed 32-bit int.
            leaf.value = hexToArgb(String(value)) | 0;
        } else if (key === "hudOpacity") {
            leaf.value = Math.max(0, Math.min(100, Math.round(Number(value))));
        } else {
            leaf.value = value;
        }
    }

    await setModuleSettings("HUD", hud);
}

/**
 * Applies a live preview of one or more settings without persisting them.
 * Used while a colour picker or slider is being dragged so the whole UI
 * follows the pointer; `updateThemeSettings` commits the final value.
 */
export function previewThemeSettings(patch: Partial<ThemeSettings>): void {
    setSettings({...get(themeSettings), ...patch});
}

/**
 * Updates one or more theme settings. The UI updates immediately and the
 * change is persisted to the HUD module asynchronously. Errors are surfaced
 * through the returned promise so the Theme panel can show a notice.
 */
export async function updateThemeSettings(patch: Partial<ThemeSettings>): Promise<void> {
    const next: ThemeSettings = {...get(themeSettings), ...patch};
    setSettings(next);

    try {
        await persistThemeSettings(patch);
        themeSyncError.set(null);
    } catch (error) {
        themeSyncError.set(error instanceof Error ? error.message : String(error));
        console.error("[SystemBounce] Failed to save theme settings.", error);
        throw error;
    }
}

/** Restores every theme setting to its default and persists the result. */
export async function resetThemeSettings(): Promise<void> {
    await updateThemeSettings({...DEFAULT_THEME_SETTINGS});
}

/**
 * Starts the theme system once. Safe to call from both App.svelte and the
 * Theme tab; subsequent calls are no-ops.
 */
export function initTheme(): void {
    if (initialized) {
        return;
    }
    initialized = true;

    applyCurrent(get(themeSettings));

    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
        mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
        mediaQuery.addEventListener("change", () => {
            const settings = get(themeSettings);
            if (settings.themeMode === "auto") {
                applyCurrent(settings);
            }
        });
    }

    listenAlways("valueChanged", (event: any) => {
        const name = event?.value?.name;
        if (typeof name === "string" && TRACKED_SERVER_NAMES.has(name)) {
            scheduleRefresh();
        }
    });

    void (async () => {
        try {
            const metadata = await getMetadata();
            if (metadata?.id) {
                themeId = metadata.id;
            }
        } catch (error) {
            console.warn("[SystemBounce] Could not read metadata; using default theme id.", error);
        }
        await refreshFromServer();
        themeReady.set(true);
    })();
}

/** Forces a re-read of the theme snapshot, e.g. after the theme is reloaded. */
export async function refreshThemeSettings(): Promise<void> {
    await refreshFromServer();
}

export {THEME_SETTING_NAMES};
