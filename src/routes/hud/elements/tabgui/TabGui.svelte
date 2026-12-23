<script lang="ts">
    import {onMount} from "svelte";
    import type {GroupedModules, Module as TModule} from "../../../../integration/types";
    import {getModules, setModuleEnabled} from "../../../../integration/rest";
    import {groupByCategory} from "../../../../integration/util";
    import Category from "./Category.svelte";
    import {getTextWidth} from "../../../../integration/text_measurement";
    import {listen} from "../../../../integration/ws";
    import {fly} from "svelte/transition";
    import Module from "./Module.svelte";
    import type {KeyEvent, ModuleToggleEvent} from "../../../../integration/events";
    import {componentStyleAttr} from "../../../../theme/component_style";

    export let settings: Record<string, any> = {};

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});

    let modules: TModule[] = [];
    let groupedModules: GroupedModules = {};
    let categories: string[] = [];
    let selectedCategoryIndex = 0;
    let selectedModuleIndex = 0;
    let renderedModules: TModule[] = [];
    let categoriesElement: HTMLElement;

    $: selectedCategory = categories[selectedCategoryIndex] ?? "";

    /*
     * Category labels are painted with the display face at 12px, uppercase,
     * so the canvas measurement used for the width ordering must use the same
     * face, size and casing.
     */
    const CATEGORY_FONT_SIZE = 12;
    const DISPLAY_FONT_STACK = '"ChicagoFLF", "Chicago", "Monaco", monospace';

    function currentFontScale(): number {
        if (typeof window === "undefined") {
            return 1;
        }

        const raw = getComputedStyle(document.documentElement).getPropertyValue("--sb-font-scale").trim();
        const parsed = parseFloat(raw);

        return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    }

    function measureCategory(name: string): number {
        const font = `400 ${CATEGORY_FONT_SIZE * currentFontScale()}px ${DISPLAY_FONT_STACK}`;

        return getTextWidth(name.toUpperCase(), font);
    }

    onMount(async () => {
        modules = (await getModules()).filter((m) => m.category !== "Client");
        groupedModules = groupByCategory(modules);

        if (typeof document !== "undefined" && document.fonts?.ready) {
            await document.fonts.ready;
        }

        categories = Object.keys(groupedModules).sort((a, b) => {
            const delta = measureCategory(b) - measureCategory(a);

            return delta !== 0 ? delta : a.localeCompare(b);
        });
    });

    async function handleKeyDown(e: KeyEvent) {
        if (e.action !== 1) {
            return;
        }

        switch (e.key) {
            case "key.keyboard.down":
                if (renderedModules.length === 0) {
                    selectedCategoryIndex =
                        (selectedCategoryIndex + 1) %
                        Object.keys(categories).length;
                } else {
                    selectedModuleIndex =
                        (selectedModuleIndex + 1) % renderedModules.length;
                }
                break;
            case "key.keyboard.up":
                if (renderedModules.length === 0) {
                    selectedCategoryIndex =
                        (selectedCategoryIndex -
                            1 +
                            Object.keys(categories).length) %
                        Object.keys(categories).length;
                } else {
                    selectedModuleIndex =
                        (selectedModuleIndex - 1 + renderedModules.length) % renderedModules.length;
                }
                break;
            case "key.keyboard.left":
                renderedModules = [];
                selectedModuleIndex = 0;
                break;
            case "key.keyboard.right":
                if (renderedModules.length > 0) {
                    return;
                }
                renderedModules =
                    groupedModules[categories[selectedCategoryIndex]];
                break;
            case "key.keyboard.enter":
                if (renderedModules.length === 0) {
                    return;
                }
                const mod = renderedModules[selectedModuleIndex];
                await setModuleEnabled(mod.name, !mod.enabled);
                break;
        }
    }

    listen("key", handleKeyDown);

    listen("moduleToggle", (e: ModuleToggleEvent) => {
        const moduleName = e.moduleName;
        const moduleEnabled = e.enabled;

        const mod = modules.find((m) => m.name === moduleName);
        if (!mod) return;

        mod.enabled = moduleEnabled;
        groupedModules = groupByCategory(modules);
        if (renderedModules.length > 0) {
            renderedModules = groupedModules[categories[selectedCategoryIndex]];
        }
    });
</script>

<div class="tabgui" style={overrideStyle}>
    <div class="categories" bind:this={categoriesElement}>
        <div class="panel-head">
            <span class="title">TabGui</span>
            <span class="stripes" aria-hidden="true"></span>
        </div>
        {#each categories as name, index}
            <Category {name} selected={index === selectedCategoryIndex} />
        {/each}
    </div>

    {#if renderedModules.length > 0}
        <div
                class="modules"
                transition:fly={{ x: -8, duration: 140 }}
                style="max-height: {categoriesElement ? categoriesElement.offsetHeight : 0}px"
        >
            <div class="panel-head">
                <span class="title">{selectedCategory}</span>
                <span class="stripes" aria-hidden="true"></span>
            </div>
            {#each renderedModules as { name, enabled }, index}
                <Module {name} {enabled} selected={selectedModuleIndex === index} />
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">

    .tabgui {
        display: flex;
        align-items: flex-start;
        width: max-content;
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-mono);
    }

    /* Both panels consume the component variables exposed on .tabgui. */
    .categories,
    .modules {
        display: flex;
        flex-direction: column;
        width: max-content;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        color: var(--sb-comp-text, var(--sb-text));
        overflow: hidden;
    }

    .categories {
        min-width: 132px;
        box-shadow: var(--sb-comp-inner, none);
    }

    .modules {
        margin-left: 4px;
        min-width: 118px;
        overflow-x: hidden;
        overflow-y: auto;
        /* --sb-comp-inner expands to two inset shadows; keep a valid empty
           fallback so the hard 3px offset shadow can be combined with it. */
        box-shadow: var(--sb-comp-inner, 0 0 0 0 transparent), 3px 3px 0 var(--sb-shadow);
        scrollbar-width: none;

        /* Hairline between sibling module rows (each row is its own component,
           so the sibling rule has to live in the list container). */
        :global(.module + .module) {
            border-top: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 22%, transparent);
        }

        &::-webkit-scrollbar {
            width: 0;
            height: 0;
        }
    }

    .panel-head {
        position: sticky;
        top: 0;
        z-index: 1;
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: calc(22px * var(--sb-font-scale));
        padding: 4px 6px;
        background-color: var(--sb-hud-bg-secondary);
        border-bottom: 1px solid var(--sb-comp-border, var(--sb-border));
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
</style>
