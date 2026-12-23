/**
 * SystemBounce — per-component style bridge.
 *
 * Every HUD component consumes theme tokens through CSS custom properties.
 * A component may override its background, border, text colour, accent colour,
 * corner radius and second border from its own HUD Editor settings. Those
 * overrides are written as inline `--sb-comp-*` custom properties on the
 * component root, so switching the global light/dark theme only swaps root
 * tokens and never resets a component-level override.
 *
 * A colour override of 0 (or a colour whose alpha is 0) means "follow the
 * theme". The colour values arrive either as ARGB numbers from the backend or
 * as hex strings from local state.
 */
import {intToRgba, rgbaToHex} from "../integration/util";

export interface ComponentStyleOptions {
    /** Setting name holding the text colour. Pass `false` to disable. */
    text?: string | false;
    /** Setting name holding the background colour. */
    bg?: string;
    /** Setting name holding the border colour. */
    border?: string;
    /** Setting name holding the accent colour. */
    accent?: string;
    /** Setting name holding the radius choice. */
    radius?: string;
    /** Setting name holding the double-border boolean. */
    double?: string;
}

const DEFAULT_OPTIONS: Required<ComponentStyleOptions> = {
    text: false,
    bg: "background",
    border: "border",
    accent: "accentColor",
    radius: "radius",
    double: "doubleBorder",
};

function isOpaqueColor(value: unknown): boolean {
    if (value === null || value === undefined || value === "") {
        return false;
    }

    if (typeof value === "number") {
        if (!Number.isFinite(value)) {
            return false;
        }

        return ((value >>> 24) & 0xff) !== 0;
    }

    if (typeof value === "string") {
        const match = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim());
        if (!match) {
            return false;
        }

        const hex = match[1];

        return hex.length === 4 ? hex[3] !== "0" : hex.length === 8 ? hex.slice(6) !== "00" : true;
    }

    return false;
}

function colorToCss(value: unknown): string | null {
    if (!isOpaqueColor(value)) {
        return null;
    }

    if (typeof value === "number") {
        return rgbaToHex(intToRgba(value >>> 0));
    }

    return typeof value === "string" ? value.trim() : null;
}

export interface ComponentStyleResult {
    /** Inline style string, e.g. `--sb-comp-bg:#...;--sb-comp-border:#...`. */
    style: string;
    /** The same values as a map, useful for debugging and tests. */
    vars: Record<string, string>;
    /** True when any per-component override is active. */
    overridden: boolean;
}

/**
 * Build the inline custom properties for one component.
 *
 * @param settings The component's settings object (camelCase keys).
 * @param options  Which setting names to read. Defaults follow the naming
 *                 convention shared by all SystemBounce HUD components.
 */
export function componentStyle(
    settings: Record<string, any> | null | undefined,
    options: ComponentStyleOptions = {}
): ComponentStyleResult {
    const opts = {...DEFAULT_OPTIONS, ...options};
    const source = settings ?? {};
    const vars: Record<string, string> = {};

    const bg = colorToCss(source[opts.bg]);
    if (bg) vars["--sb-comp-bg"] = bg;

    const border = colorToCss(source[opts.border]);
    if (border) vars["--sb-comp-border"] = border;

    const accent = colorToCss(source[opts.accent]);
    if (accent) vars["--sb-comp-accent"] = accent;

    if (opts.text) {
        const text = colorToCss(source[opts.text]);
        if (text) vars["--sb-comp-text"] = text;
    }

    const radius = source[opts.radius];
    if (typeof radius === "number") {
        if (radius > 0) vars["--sb-comp-radius"] = `${radius}px`;
    } else if (typeof radius === "string" && radius !== "" && radius !== "Theme") {
        vars["--sb-comp-radius"] = `${parseInt(radius, 10) || 0}px`;
    }

    if (source[opts.double] === true) {
        vars["--sb-comp-inner"] =
            "inset 0 0 0 2px var(--sb-comp-bg, var(--sb-hud-bg)), inset 0 0 0 3px var(--sb-comp-border, var(--sb-border))";
    }

    const style = Object.entries(vars)
        .map(([key, value]) => `${key}:${value}`)
        .join(";");

    return {style, vars, overridden: style.length > 0};
}

/**
 * Svelte-friendly helper: returns only the inline style string.
 */
export function componentStyleAttr(
    settings: Record<string, any> | null | undefined,
    options: ComponentStyleOptions = {}
): string {
    return componentStyle(settings, options).style;
}
