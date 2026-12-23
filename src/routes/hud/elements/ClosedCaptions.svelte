<script lang="ts">
    import {onMount} from "svelte";
    import {listen} from "../../../integration/ws";
    import type {ClosedCaptionEntry, ClosedCaptionsEvent} from "../../../integration/events";
    import TextComponent from "../../menu/common/TextComponent.svelte";
    import {componentStyleAttr} from "../../../theme/component_style";

    export let settings: Record<string, any> = {};

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});
    $: showHeader = settings.showHeader ?? true;

    let entries: ClosedCaptionEntry[] = [];

    function currentFontScale(): number {
        if (typeof window === "undefined") {
            return 1;
        }

        const raw = getComputedStyle(document.documentElement).getPropertyValue("--sb-font-scale").trim();
        const parsed = parseFloat(raw);

        return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    }

    // TextComponent writes its font size as an inline px value, so hand it the
    // already-scaled number; string entries use the CSS calc() below.
    let captionFontSize = 14;

    onMount(() => {
        captionFontSize = Math.round(14 * currentFontScale());
    });

    listen("closedCaptions", (event: ClosedCaptionsEvent) => {
        entries = event.entries;
    });
</script>

{#if entries.length > 0}
    <div class="closed-captions" style={overrideStyle}>
        {#if showHeader}
            <div class="panel-head">
                <span class="mark" aria-hidden="true"></span>
                <span class="title">Captions</span>
                <span class="stripes" aria-hidden="true"></span>
            </div>
        {/if}
        <div class="entries">
            {#each entries as entry}
                <div class="closed-caption-entry">
                    <span
                            class="arrow"
                            class:visible={entry.direction === "LEFT"}
                            aria-hidden={entry.direction !== "LEFT"}
                    >&lt;</span>
                    <span class="text">
                        {#if typeof entry.text === "string"}
                            {entry.text}
                        {:else}
                            <TextComponent
                                    fontSize={captionFontSize}
                                    textComponent={entry.text}
                                    inheritedColor="var(--sb-comp-text, var(--sb-text))"
                            />
                        {/if}
                    </span>
                    <span
                            class="arrow"
                            class:visible={entry.direction === "RIGHT"}
                            aria-hidden={entry.direction !== "RIGHT"}
                    >&gt;</span>
                </div>
            {/each}
        </div>
    </div>
{/if}

<style lang="scss">

    .closed-captions {
        display: flex;
        flex-direction: column;
        width: max-content;
        max-width: 420px;
        overflow: hidden;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        box-shadow: var(--sb-comp-inner, none);
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-mono);
    }

    .panel-head {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: calc(22px * var(--sb-font-scale));
        padding: 4px 6px;
        background-color: var(--sb-hud-bg-secondary);
        border-bottom: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .mark {
        flex: 0 0 auto;
        width: 6px;
        height: 6px;
        background-color: var(--sb-comp-accent, var(--sb-accent));
    }

    .title {
        flex: 0 0 auto;
        font-family: var(--sb-font-display);
        font-size: calc(11px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        white-space: nowrap;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .stripes {
        flex: 1 1 auto;
        align-self: stretch;
        min-width: 24px;
        min-height: calc(10px * var(--sb-font-scale));
        opacity: 0.55;
        background: repeating-linear-gradient(
            180deg,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 70%, transparent) 0,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 70%, transparent) 1px,
            transparent 1px,
            transparent 3px
        );
    }

    .entries {
        display: flex;
        flex-direction: column-reverse;
        align-items: stretch;
        padding: 4px 0;
    }

    .closed-caption-entry {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        padding: 4px 8px;

        & + & {
            border-top: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 22%, transparent);
        }
    }

    .arrow {
        flex: 0 0 auto;
        width: 8px;
        text-align: center;
        font-family: var(--sb-font-mono);
        font-size: calc(12px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1;
        color: var(--sb-comp-accent, var(--sb-accent));
        visibility: hidden;

        &.visible {
            visibility: visible;
        }
    }

    .text {
        flex: 1;
        min-width: 0;
        font-family: var(--sb-font-mono);
        font-size: calc(14px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1.3;
        color: var(--sb-comp-text, var(--sb-text));
        overflow-wrap: anywhere;
    }

    /* Captions are content, not game-coloured labels: force the themed text
       colour over TextComponent's inline colour so TextColor and light/dark
       surfaces always stay readable, while bold/italic/etc. are preserved. */
    .text :global(.text-component .text) {
        color: var(--sb-comp-text, var(--sb-text)) !important;
    }
</style>
