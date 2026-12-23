<script lang="ts">
    import type {GroupedModules, Module} from "../../integration/types";
    import Panel from "./Panel.svelte";
    import GlobalSettings from "./GlobalSettings.svelte";
    import Search from "./Search.svelte";
    import Description from "./Description.svelte";
    import {fade} from "svelte/transition";
    import {onMount} from "svelte";
    import {getCategories, getModules} from "../../integration/rest";
    import {groupByCategory} from "../../integration/util";
    import {gridSize, showGrid} from "./clickgui_store";
    import ScaledClickGuiContent from "./ScaledClickGuiContent.svelte";

    let categories = $state<GroupedModules>({});
    let modules = $state<Module[]>([]);
    let icons = $state<Record<string, string>>({});

    onMount(async () => {
        modules = await getModules();
        categories = groupByCategory(modules);
        icons = Object.fromEntries(
            (await getCategories())
                .filter(category => category.icon)
                .map(category => [category.name, category.icon!])
        );
    });
</script>

<ScaledClickGuiContent>
    <div
            class="clickgui"
            class:grid={$showGrid}
            style="background-size: {$gridSize}px {$gridSize}px;"
            transition:fade|global={{duration: 140}}
    >
        <Description/>
        <Search modules={structuredClone($state.snapshot(modules))}/>

        {#each Object.entries(categories) as [category, modules], panelIndex (category)}
            <Panel {category} {modules} {panelIndex} icon={icons[category]}/>
        {/each}

        {#if Object.keys(categories).length > 0}
            <Panel
                    category="Settings"
                    panelIndex={Object.keys(categories).length}
                    icon="img/clickgui/icon-client.svg"
            >
                <GlobalSettings/>
            </Panel>
        {/if}
    </div>
</ScaledClickGuiContent>

<style lang="scss">
  .clickgui {
    position: absolute;
    inset: 0;

    &.grid {
      /* Hard 1px System 6 desktop grid, kept subtle so panels stay dominant. */
      background-image: linear-gradient(to right, color-mix(in srgb, var(--sb-border-subtle) 32%, transparent) 1px, transparent 1px),
      linear-gradient(to bottom, color-mix(in srgb, var(--sb-border-subtle) 32%, transparent) 1px, transparent 1px);
    }
  }
</style>
