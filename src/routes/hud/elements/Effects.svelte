<script lang="ts">
    import {listen} from "../../../integration/ws";
    import type {ClientPlayerDataEvent, ClientPlayerEffectEvent} from "../../../integration/events";
    import type {StatusEffect} from "../../../integration/types";
    import {effectTextureUrl} from "../../../integration/rest";
    import {componentStyleAttr} from "../../../theme/component_style";

    export let settings: Record<string, any> = {};

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});

    let effects: StatusEffect[] = [];

    listen("clientPlayerData", (event: ClientPlayerDataEvent) => {
        effects = event.playerData.effects;
    });

    listen("clientPlayerEffect", (event: ClientPlayerEffectEvent) => {
        effects = event.effects;
    });

    function formatTime(duration: number): string {
        if (duration === -1) {
            return "*:*";
        }

        const totalSeconds = Math.floor(duration / 20);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return `${minutes}:${seconds.toString().padStart(2, "0")}`;
    }

    function formatAmplifier(n: number): string {
        return (n + 1).toString();
    }
</script>

{#if effects.length > 0}
    <div class="effects" style={overrideStyle}>
        <div class="panel-head">
            <span class="mark" aria-hidden="true"></span>
            <span class="title">Effects</span>
            <span class="stripes" aria-hidden="true"></span>
            <span class="count">{effects.length}</span>
        </div>
        <div class="rows">
            {#each effects as e}
                <div class="effect">
                    <span class="icon-frame">
                        <img class="effect-icon" src={effectTextureUrl(e.effect)} alt={e.localizedName}/>
                    </span>
                    <span class="name">{e.localizedName}<span
                            class="amplifier">{formatAmplifier(e.amplifier)}</span></span>
                    <span class="duration">{formatTime(e.duration)}</span>
                </div>
            {/each}
        </div>
    </div>
{/if}

<style lang="scss">

    .effects {
        display: flex;
        flex-direction: column;
        width: max-content;
        min-width: 184px;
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
        min-width: 18px;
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

    .count {
        flex: 0 0 auto;
        font-family: var(--sb-font-mono);
        font-size: calc(11px * var(--sb-font-scale));
        line-height: 1;
        color: color-mix(in srgb, var(--sb-comp-text, var(--sb-text)) 60%, transparent);
        font-variant-numeric: tabular-nums;
    }

    .rows {
        display: flex;
        flex-direction: column;
        padding: 4px 6px 5px;
    }

    .effect {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 0;
        min-width: 0;

        & + & {
            border-top: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 22%, transparent);
        }
    }

    .icon-frame {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        background-color: var(--sb-hud-bg-inset);
        border: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 45%, transparent);
    }

    .effect-icon {
        width: 14px;
        height: 14px;
        image-rendering: pixelated;
        image-rendering: -moz-crisp-edges;
        image-rendering: crisp-edges;
    }

    .name {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 4px;
        font-family: var(--sb-font-mono);
        font-size: calc(12px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1.2;
        color: var(--sb-comp-text, var(--sb-text));
        white-space: nowrap;
    }

    .amplifier {
        flex: 0 0 auto;
        display: inline-block;
        padding: 0 3px;
        font-family: var(--sb-font-mono);
        font-size: calc(11px * var(--sb-font-scale));
        line-height: 1.35;
        color: var(--sb-comp-accent, var(--sb-accent));
        background-color: color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 16%, transparent);
        border: 1px solid color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 38%, transparent);
    }

    /* Inset, accent-tinted duration readout acting as the row's time bar. */
    .duration {
        flex: 0 0 auto;
        margin-left: 2px;
        min-width: 38px;
        padding: 1px 5px;
        text-align: center;
        font-family: var(--sb-font-mono);
        font-size: calc(12px * var(--sb-font-scale));
        line-height: 1.3;
        font-variant-numeric: tabular-nums;
        color: var(--sb-comp-text, var(--sb-text));
        background-color: color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 14%, var(--sb-hud-bg-inset));
        border: 1px solid color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 38%, transparent);
    }
</style>
