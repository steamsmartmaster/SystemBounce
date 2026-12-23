<script lang="ts">
    import type {ClientPlayerDataEvent} from "../../../integration/events";
    import type {PlayerData} from "../../../integration/types";
    import {intToRgba, rgbaToHex} from "../../../integration/util";
    import {listen} from "../../../integration/ws";
    import {fly} from "svelte/transition";
    import {componentStyleAttr} from "../../../theme/component_style";

    interface TextDecorations {
        bold?: boolean;
        italic?: boolean;
        underline?: boolean;
        strikethrough?: boolean;
    }

    interface TextShadowSettings {
        enabled?: boolean;
        offsetX?: number;
        offsetY?: number;
        blurRadius?: number;
        color?: number | string;
    }

    interface TextGlowSettings {
        enabled?: boolean;
        radius?: number;
        color?: number | string;
    }

    interface TextSettings {
        text?: string;
        color?: number | string;
        font?: string;
        size?: number;
        align?: string;
        decorations?: TextDecorations;
        shadow?: TextShadowSettings;
        glow?: TextGlowSettings;
        [key: string]: any;
    }

    export let settings: Record<string, any> = {};
    export let componentId: string = "";

    let playerData: PlayerData | null = null;
    let cSettings: TextSettings = {};
    let processedText = "";
    let contentStyle = "";

    const PLACEHOLDER_PATTERN = /{(\w+(?:\.\w+)*)}/g;
    const UPDATE_TIMEOUT = 100;

    let lastUpdate = Date.now();

    listen("clientPlayerData", (event: ClientPlayerDataEvent) => {
        if (Date.now() - lastUpdate < UPDATE_TIMEOUT) return;
        lastUpdate = Date.now();

        playerData = event.playerData;
    });

    $: cSettings = (settings ?? {}) as TextSettings;
    $: overrideStyle = componentStyleAttr(settings, {text: "color"});
    $: doubleBorder = Boolean(cSettings.doubleBorder);
    $: alignClass = normalizeAlign(cSettings.align);
    $: playerText = typeof cSettings.text === "string" ? cSettings.text : String(cSettings.text ?? "");
    $: processedText = processText(playerText, playerData);
    $: empty = processedText.length === 0;
    $: contentStyle = createTextStyle(cSettings);

    function processText(text: string, data: PlayerData | null): string {
        if (!text || !data) {
            return text || "";
        }

        return text.replace(PLACEHOLDER_PATTERN, (match, path: string) => {
            const value = resolvePath(data, path);

            return value === null || value === undefined ? match : formatValue(value);
        });
    }

    function resolvePath(source: PlayerData, path: string): unknown {
        let value: any = source;

        for (const key of path.split(".")) {
            value = value ? value[key] : null;
        }

        return value;
    }

    function formatValue(value: unknown): string {
        switch (typeof value) {
            case "number":
                return Number.isInteger(value) ? value.toString() : value.toFixed(2);
            case "object":
                return JSON.stringify(value);
            default:
                return String(value);
        }
    }

    function normalizeAlign(value: unknown): string {
        return value === "Center" || value === "Right" ? value.toLowerCase() : "left";
    }

    function resolveFontFamily(font: unknown): string {
        const raw = String(font ?? "").trim();
        const key = raw.toLowerCase();

        if (key === "monaco") return "var(--sb-font-mono)";
        if (key === "chicagoflf" || key === "chicago") return "var(--sb-font-display)";
        if (key === "chikarego2" || key === "chikarego") return "var(--sb-font-kare)";
        if (key === "finderskeepers") return "var(--sb-font-finder)";
        if (!raw || key === "inter" || key === "system" || key === "default" || key === "sans" || key === "body") {
            return "var(--sb-font-body)";
        }

        const safe = raw.replace(/[^A-Za-z0-9 _-]/g, "");

        return safe ? `"${safe}", var(--sb-font-body)` : "var(--sb-font-body)";
    }

    function clampSize(value: unknown): number {
        const parsed = Number(value);

        if (!Number.isFinite(parsed) || parsed <= 0) {
            return 14;
        }

        return Math.max(1, Math.min(100, parsed));
    }

    function clampOffset(value: unknown): number {
        const parsed = Number(value);

        return Number.isFinite(parsed) ? Math.max(-10, Math.min(10, Math.round(parsed))) : 0;
    }

    /**
     * Resolve a user colour setting to CSS. Color settings are ARGB integers
     * coming from the backend, hex strings from local state, or 0 / alpha 0
     * when the user follows the theme. `fallback` is a theme token expression.
     */
    function toCssColor(value: unknown, fallback: string): string {
        if (typeof value === "number" && Number.isFinite(value)) {
            if (((value >>> 24) & 0xff) === 0) {
                return fallback;
            }

            return rgbaToHex(intToRgba(value >>> 0));
        }

        if (typeof value === "string") {
            const trimmed = value.trim();
            const match = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(trimmed);

            if (match) {
                const hex = match[1];
                const alphaZero = hex.length === 4 ? hex[3] === "0" : hex.length === 8 ? hex.slice(6) === "00" : false;

                return alphaZero ? fallback : trimmed;
            }
        }

        return fallback;
    }

    function getTextDecoration(decorations: TextDecorations | undefined): string {
        const source = decorations ?? {};

        return [
            source.underline ? "underline" : undefined,
            source.strikethrough ? "line-through" : undefined,
        ]
            .filter(Boolean)
            .join(" ") || "none";
    }

    /**
     * Hard offset shadow, no blur. The legacy blur radius setting is kept in
     * the configuration but intentionally ignored so nothing renders a glow.
     * When both offsets are 0 a 1px hard shadow is used so enabling Shadow
     * always produces a visible System 6 shadow.
     */
    function createTextShadow(shadow: TextShadowSettings | undefined): string {
        if (!shadow?.enabled) {
            return "";
        }

        let offsetX = clampOffset(shadow.offsetX);
        let offsetY = clampOffset(shadow.offsetY);

        if (offsetX === 0 && offsetY === 0) {
            offsetX = 1;
            offsetY = 1;
        }

        return `${offsetX}px ${offsetY}px 0 ${toCssColor(shadow.color, "var(--sb-shadow)")}`;
    }

    /**
     * Hard 4-direction outline instead of a blurred glow. The radius setting
     * is clamped to 1..10px so the outline stays crisp.
     */
    function createTextGlow(glow: TextGlowSettings | undefined): string {
        if (!glow?.enabled) {
            return "";
        }

        const parsedRadius = Number(glow.radius);
        const radius = Number.isFinite(parsedRadius) ? Math.max(1, Math.min(10, Math.round(parsedRadius))) : 1;
        const color = toCssColor(glow.color, "var(--sb-text)");

        return [
            `${radius}px 0 0 ${color}`,
            `-${radius}px 0 0 ${color}`,
            `0 ${radius}px 0 ${color}`,
            `0 -${radius}px 0 ${color}`,
        ].join(", ");
    }

    function createTextStyle(source: TextSettings): string {
        const decorations = source.decorations ?? {};
        const shadows = [createTextShadow(source.shadow), createTextGlow(source.glow)].filter(Boolean).join(", ");

        return [
            `font-family: ${resolveFontFamily(source.font)}`,
            `font-size: calc(${clampSize(source.size)}px * var(--sb-font-scale))`,
            `font-weight: ${decorations.bold ? "700" : "400"}`,
            `font-style: ${decorations.italic ? "italic" : "normal"}`,
            `text-decoration: ${getTextDecoration(decorations)}`,
            `text-shadow: ${shadows || "none"}`,
        ].join("; ");
    }
</script>

<div
    class="text align-{alignClass}"
    class:double-border={doubleBorder}
    class:empty={empty}
    style={overrideStyle}
    data-component-id={componentId || undefined}
    transition:fly={{duration: 140, y: 2}}
>
    <span class="rail" aria-hidden="true"></span>
    <span class="content" style={contentStyle}>{processedText}</span>
</div>

<style lang="scss">
    .text {
        position: relative;
        display: inline-flex;
        align-items: stretch;
        gap: 6px;
        width: fit-content;
        max-width: none;
        padding: 5px 8px 5px 6px;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        color: var(--sb-comp-text, var(--sb-text));
        box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
        white-space: nowrap;
        user-select: none;
        pointer-events: none;
        z-index: 1000;
    }

    .text.double-border {
        padding: 4px;
    }

    .rail {
        flex: 0 0 2px;
        width: 2px;
        background-color: var(--sb-comp-accent, var(--sb-accent));
    }

    .text.empty .rail {
        display: none;
    }

    .content {
        display: block;
        min-width: 0;
        white-space: pre-wrap;
        text-align: inherit;
    }

    .text.align-left {
        text-align: left;
    }

    .text.align-center {
        text-align: center;
    }

    .text.align-right {
        text-align: right;
    }
</style>
