<script lang="ts">
    import {listen} from "../../../integration/ws";
    import {fly} from "svelte/transition";
    import {itemTextureUrl} from "../../../integration/rest";
    import {componentStyleAttr} from "../../../theme/component_style";

    export let settings: Record<string, any> = {};

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});
    $: doubleBorder = Boolean(settings.doubleBorder);
    $: iconPosition = normalizeIconPosition(settings.iconPosition);
    $: showIcon = Boolean(nextBlock) && iconPosition !== "None";

    let nextBlock: string | undefined = undefined;
    let count: number | undefined = undefined;

    listen("blockCountChange", (data) => {
        nextBlock = data.nextBlock;
        count = data.count;
    });

    function normalizeIconPosition(value: unknown): string {
        switch (value) {
            case "None":
            case "Left":
            case "Right":
            case "Top":
            case "Bottom":
                return value;
            default:
                return "Left";
        }
    }
</script>

{#if count !== undefined}
    <div
        class="counter"
        class:double-border={doubleBorder}
        style={overrideStyle}
        in:fly={{duration: 140, y: 2}}
        out:fly={{duration: 140, y: 2}}
        role="group"
        aria-label="Blocks: {count}"
    >
        <div class="titlebar">
            <span class="close-box" aria-hidden="true"></span>
            <span class="title">Blocks</span>
            <span class="stripes" aria-hidden="true"></span>
        </div>
        <div class="body {iconPosition}">
            {#if showIcon}
                <div class="icon-frame">
                    <img class="icon" src={itemTextureUrl(nextBlock!)} alt="" />
                </div>
            {/if}
            <div class="readout">
                <div class="count">{count}</div>
                <div class="segments" aria-hidden="true"></div>
            </div>
        </div>
    </div>
{/if}

<style lang="scss">
    .counter {
        display: inline-flex;
        flex-direction: column;
        width: max-content;
        white-space: nowrap;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        color: var(--sb-comp-text, var(--sb-text));
        box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
        overflow: hidden;
        user-select: none;
        translate: -100% 0;
    }

    .counter.double-border {
        padding: 4px;
    }

    .titlebar {
        display: flex;
        align-items: center;
        gap: 5px;
        min-width: 92px;
        padding: 3px 6px;
        background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 10%, var(--sb-comp-bg, var(--sb-hud-bg)));
        border-bottom: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .close-box {
        position: relative;
        flex: 0 0 auto;
        width: 9px;
        height: 9px;
        background-color: var(--sb-comp-accent, var(--sb-accent));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .close-box::after {
        content: "";
        position: absolute;
        inset: 2px;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    }

    .title {
        flex: 0 0 auto;
        font-family: var(--sb-font-display);
        font-size: calc(11px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .stripes {
        flex: 1 1 auto;
        min-width: 18px;
        height: 9px;
        background: repeating-linear-gradient(
            90deg,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 45%, transparent) 0 1px,
            transparent 1px 4px
        );
    }

    .body {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 5px 8px;
    }

    .body.left {
        flex-direction: row;
    }

    .body.right {
        flex-direction: row-reverse;
    }

    .body.top {
        flex-direction: column;
        gap: 4px;
    }

    .body.bottom {
        flex-direction: column-reverse;
        gap: 4px;
    }

    .icon-frame {
        display: grid;
        place-items: center;
        flex: 0 0 auto;
        width: 30px;
        height: 30px;
        background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 8%, var(--sb-comp-bg, var(--sb-hud-bg)));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .icon {
        display: block;
        width: 24px;
        height: 24px;
        image-rendering: pixelated;
    }

    .readout {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 32px;
    }

    .body.top .readout,
    .body.bottom .readout {
        align-items: center;
        min-width: 40px;
    }

    .count {
        font-family: var(--sb-font-mono);
        font-size: calc(22px * var(--sb-font-scale));
        font-weight: 700;
        line-height: 1;
        letter-spacing: 0.02em;
        text-align: right;
        font-variant-numeric: tabular-nums;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .body.top .count,
    .body.bottom .count {
        text-align: center;
    }

    .segments {
        height: 4px;
        background: repeating-linear-gradient(
            90deg,
            var(--sb-comp-accent, var(--sb-accent)) 0 5px,
            transparent 5px 7px
        );
    }
</style>
