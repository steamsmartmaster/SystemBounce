<script lang="ts">
    import {listen} from "../../../../integration/ws";
    import type {KeyEvent} from "../../../../integration/events";
    import type {MinecraftKeybind} from "../../../../integration/types";

    export let gridArea: string;
    export let key: MinecraftKeybind | undefined;

    let active = false;

    listen("key", (e: KeyEvent) => {
        if (e.key !== key?.key.translationKey) {
            return;
        }

        active = e.action === 1 || e.action === -1;
    });
</script>

<div class="key" style="grid-area: {gridArea};" class:active>
    {key?.key.localized ?? "???"}
</div>

<style lang="scss">

    .key {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 0;
        height: 46px;
        padding: 0 2px;
        background-color: var(--sb-hud-bg-secondary);
        color: var(--sb-comp-text, var(--sb-text));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: 0;
        box-shadow: 2px 2px 0 var(--sb-shadow);
        font-family: var(--sb-font-display);
        font-size: calc(15px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1;
        letter-spacing: 0.04em;
        text-align: center;
        text-transform: uppercase;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: background-color 100ms ease-out, color 100ms ease-out, transform 120ms ease-out;

        &:hover {
            background-color: var(--sb-hud-bg-raised);
        }

        /* Pressed keycap: accent fill + accent text, travelling into the
           hard 2px offset shadow (bevel) instead of a glow. */
        &.active {
            background-color: var(--sb-comp-accent, var(--sb-accent));
            color: var(--sb-accent-text);
            transform: translate(2px, 2px);
            box-shadow: none;
        }
    }
</style>
