<script lang="ts">
    import {fly} from "svelte/transition";
    import {componentStyleAttr} from "../../../theme/component_style";

    export let settings: Record<string, any> = {};

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});
    $: fontFamily = resolveFontFamily(settings.font);
    $: wordmarkStyle = `font-family: ${fontFamily};`;
    $: doubleBorder = Boolean(settings.doubleBorder);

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
</script>

<div
    class="watermark"
    class:double-border={doubleBorder}
    style={overrideStyle}
    transition:fly={{duration: 140, y: 2}}
    role="img"
    aria-label="SystemBounce 1.0.0 — System 6"
>
    <div class="monogram" aria-hidden="true"><span>SB</span></div>
    <div class="body" aria-hidden="true">
        <div class="wordmark-row">
            <span class="wordmark" style={wordmarkStyle}>SystemBounce</span>
            <span class="version">1.0.0</span>
        </div>
        <div class="meta-row">
            <span class="stripe"></span>
            <span class="tag">System 6</span>
        </div>
        <div class="underbar"></div>
    </div>
</div>

<style lang="scss">
    .watermark {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        width: max-content;
        padding: 5px 8px 5px 6px;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        color: var(--sb-comp-text, var(--sb-text));
        box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
        user-select: none;
        white-space: nowrap;
    }

    .watermark.double-border {
        padding: 4px;
    }

    .monogram {
        display: grid;
        place-items: center;
        flex: 0 0 auto;
        width: 30px;
        height: 30px;
        background-color: var(--sb-comp-accent, var(--sb-accent));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        color: var(--sb-accent-text);
        font-family: var(--sb-font-display);
        font-size: calc(12px * var(--sb-font-scale));
        letter-spacing: 0.04em;
        line-height: 1;
    }

    .body {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .wordmark-row {
        display: flex;
        align-items: baseline;
        gap: 6px;
    }

    .wordmark {
        font-family: var(--sb-font-display);
        font-size: calc(15px * var(--sb-font-scale));
        line-height: 1.05;
        letter-spacing: 0.01em;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .version {
        flex: 0 0 auto;
        padding: 1px 3px;
        background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 8%, transparent);
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-mono);
        font-size: calc(11px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.02em;
    }

    .meta-row {
        display: flex;
        align-items: center;
        gap: 5px;
    }

    .stripe {
        flex: 0 0 auto;
        width: 16px;
        height: 5px;
        background: repeating-linear-gradient(
            135deg,
            var(--sb-comp-accent, var(--sb-accent)) 0 2px,
            transparent 2px 4px
        );
    }

    .tag {
        font-family: var(--sb-font-display);
        font-size: calc(11px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .underbar {
        height: 2px;
        background: repeating-linear-gradient(
            90deg,
            var(--sb-comp-accent, var(--sb-accent)) 0 6px,
            transparent 6px 9px
        );
    }
</style>
