<script lang="ts">
    import {afterUpdate} from "svelte";
    import {setModuleEnabled} from "../../../../integration/rest";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../theme/theme_config";

    export let name: string;
    export let enabled: boolean;
    export let selected: boolean;

    let moduleElement: HTMLElement;

    afterUpdate(() => {
        if (moduleElement && selected) {
            moduleElement.scrollIntoView({
                behavior: "auto",
                block: "nearest",
            });
        }
    });

    async function handleKeyDown(e: KeyboardEvent) {
        if (selected && e.key === "Enter") {
            await setModuleEnabled(name, !enabled);
        }
    }
</script>

<svelte:window on:keydown={handleKeyDown} />

<div class="module" class:enabled class:selected bind:this={moduleElement}>
    <span class="pip" aria-hidden="true"></span>
    <span class="name">{$spaceSeperatedNames ? convertToSpacedString(name) : name}</span>
</div>

<style lang="scss">

    .module {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 24px;
        padding: 4px 10px 4px 8px;
        color: color-mix(in srgb, var(--sb-comp-text, var(--sb-text)) 62%, transparent);
        font-family: var(--sb-font-mono);
        font-size: calc(12px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1.15;
        white-space: nowrap;
        transition: background-color 100ms ease-out, color 100ms ease-out;

        .name {
            transition: transform 120ms ease-out;
        }

        &.enabled {
            color: var(--sb-comp-text, var(--sb-text));
        }

        &.selected {
            background-color: color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 18%, transparent);
            box-shadow: inset 3px 0 0 var(--sb-comp-accent, var(--sb-accent));

            .name {
                transform: translateX(2px);
            }

            .pip {
                border-color: var(--sb-comp-accent, var(--sb-accent));
            }
        }

        &.selected.enabled {
            color: var(--sb-comp-text, var(--sb-text));
        }
    }

    .pip {
        flex: 0 0 auto;
        width: 6px;
        height: 6px;
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        background-color: transparent;
        transition: background-color 100ms ease-out;
    }

    .module.enabled .pip {
        border-color: var(--sb-comp-accent, var(--sb-accent));
        background-color: var(--sb-comp-accent, var(--sb-accent));
    }
</style>
