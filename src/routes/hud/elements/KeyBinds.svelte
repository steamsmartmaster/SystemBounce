<script lang="ts">
    import {onMount} from "svelte";
    import {getModules} from "../../../integration/rest";
    import {listen} from "../../../integration/ws";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import type {Module} from "../../../integration/types";
    import {UNKNOWN_KEY} from "../../../util/utils";
    import BindDisplay from "../../clickgui/setting/bind/BindDisplay.svelte";
    import {componentStyleAttr} from "../../../theme/component_style";

    export let settings: Record<string, any> = {};

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});

    let modules: Module[] = [];

    async function updateModulesWithBinds() {
        modules = (await getModules()).filter(m => m.keyBind.boundKey !== UNKNOWN_KEY);
    }

    listen("moduleToggle", updateModulesWithBinds);
    listen("valueChanged", async (e) => {
        if (e.value.name === "Bind") {
            await updateModulesWithBinds();
        }
    })

    onMount(async () => {
        await updateModulesWithBinds();
    });
</script>

<div class="keybinds" style={overrideStyle}>
    <div class="panel-head">
        <span class="mark" aria-hidden="true"></span>
        <span class="title">KeyBinds</span>
        <span class="stripes" aria-hidden="true"></span>
    </div>
    <div class="entries">
        {#each modules as m (m.name)}
            <div class="row" class:enabled={m.enabled}>
                <span class="module-name">{$spaceSeperatedNames ? convertToSpacedString(m.name) : m.name}</span>
                <span class="keycap" class:muted={!m.enabled}>
                    <BindDisplay boundKey={m.keyBind.boundKey} modifiers={m.keyBind.modifiers}/>
                </span>
            </div>
        {:else}
            <div class="no-binds">No key bindings</div>
        {/each}
    </div>
</div>

<style lang="scss">

    .keybinds {
        display: flex;
        flex-direction: column;
        width: max-content;
        min-width: 160px;
        max-width: 250px;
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
        min-width: 20px;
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
        flex-direction: column;
        padding: 4px 7px 5px;
    }

    .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        min-width: 0;
        padding: 4px 0;

        & + & {
            border-top: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 22%, transparent);
        }
    }

    .module-name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: var(--sb-font-display);
        font-size: calc(12px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1.15;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: color-mix(in srgb, var(--sb-comp-text, var(--sb-text)) 62%, transparent);
    }

    .row.enabled .module-name {
        color: var(--sb-comp-text, var(--sb-text));
    }

    /* Square keycap framing the bind; enabled rows use the accent border,
       disabled rows fall back to a muted hairline box. */
    .keycap {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        min-width: max-content;
        padding: 1px 5px;
        background-color: color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 14%, var(--sb-hud-bg-secondary));
        border: 1px solid var(--sb-comp-accent, var(--sb-accent));
        border-radius: 0;
        box-shadow: 1px 1px 0 var(--sb-shadow);
        color: var(--sb-comp-accent, var(--sb-accent));
        font-family: var(--sb-font-mono);
        font-size: calc(11px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1.4;
        letter-spacing: 0.02em;
        white-space: nowrap;

        /* BindDisplay ships a 12px wrapper with its own text colours; shrink
           it to keycap size and let it inherit the enabled/disabled colour so
           the whole cap reads as one square key. */
        :global(.wrapper) {
            column-gap: 2px;
            font-family: var(--sb-font-mono);
            font-size: calc(11px * var(--sb-font-scale)) !important;
        }

        :global(.boundKey),
        :global(.modifier),
        :global(.dimmed) {
            color: inherit !important;
        }

        :global(.modifier:after) {
            color: color-mix(in srgb, currentColor 70%, transparent) !important;
        }

        &.muted {
            background-color: transparent;
            border-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 48%, transparent);
            box-shadow: none;
            color: color-mix(in srgb, var(--sb-comp-text, var(--sb-text)) 55%, transparent);
        }
    }

    .no-binds {
        padding: 3px 0;
        font-family: var(--sb-font-mono);
        font-size: calc(12px * var(--sb-font-scale));
        line-height: 1.3;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: color-mix(in srgb, var(--sb-comp-text, var(--sb-text)) 60%, transparent);
    }
</style>
