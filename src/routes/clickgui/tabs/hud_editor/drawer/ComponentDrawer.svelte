<script lang="ts">
    import type {HudComponentCatalogEntry, Metadata} from "../../../../../integration/types";
    import {onMount, tick} from "svelte";
    import {addComponent, getComponentCatalog, getMetadata} from "../../../../../integration/rest";
    import DrawerHudComponent from "./DrawerHudComponent.svelte";
    import {fly} from "svelte/transition";
    import {escapeLayer} from "../../../../../integration/escape";

    let metadata: Metadata;

    let drawerShown = $state(false);
    let components: HudComponentCatalogEntry[] = $state([]);
    let filteredComponents: HudComponentCatalogEntry[] = $state([]);
    let drawerElement: HTMLElement | null = $state(null);
    let searchInput: HTMLInputElement | null = $state(null);
    let query = $state("");

    onMount(async () => {
        metadata = await getMetadata();
        await refreshComponents();
    });

    async function refreshComponents() {
        components = (await getComponentCatalog(metadata.id)).sort((a, b) => a.name.localeCompare(b.name));
        filteredComponents = components.filter(c => c.name.toLowerCase().includes(query.toLowerCase()));
    }

    function handleWindowClick(e: MouseEvent) {
        if (!e.target || !drawerElement) return;

        if (!drawerElement.contains(e.target as HTMLBRElement)) {
            drawerShown = false;
        }
    }

    function handleSearch() {
        filteredComponents = components.filter(c => c.name.toLowerCase().includes(query.toLowerCase()));
    }

    async function toggleDrawer() {
        drawerShown = !drawerShown;
        query = "";

        if (drawerShown) {
            await refreshComponents();
            await tick();
            searchInput?.focus();
        }
    }

    async function handleAddComponent(component: HudComponentCatalogEntry) {
        await addComponent(component.id);
        if (component.singleton) {
            component.canAdd = false;
        }
        drawerShown = false;
        query = "";
    }

    function closeDrawer() {
        drawerShown = false;
        query = "";
    }

    const layer = escapeLayer(() => {
        drawerShown = false;
        query = "";
    });
    $effect(() => layer.setOpen(drawerShown));
</script>

<svelte:window onclick={handleWindowClick}/>

<div class="component-drawer" bind:this={drawerElement}>
    <button class="button-toggle-drawer" onclick={toggleDrawer} transition:fly={{duration: 140, y: -10}}>Add Component</button>

    {#if drawerShown}
        <div class="drawer" transition:fly={{ y: -10, duration: 140 }}>
            <div class="drawer-titlebar">
                <span class="drawer-caption">Components</span>
                <span class="drawer-stripes" aria-hidden="true"></span>
                <button class="drawer-close" onclick={closeDrawer} title="Close" aria-label="Close">
                    <svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
                        <path d="M2 2l6 6M8 2l-6 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/>
                    </svg>
                </button>
            </div>

            <div class="drawer-search">
                <input bind:this={searchInput} type="text" class="input-search" placeholder="Search" bind:value={query}
                       oninput={handleSearch}>
            </div>

            <div class="component-list">
                {#if filteredComponents.length !== 0}
                    {#each filteredComponents as c}
                        <DrawerHudComponent component={c} onselect={handleAddComponent}/>
                    {/each}
                {:else}
                    <span class="no-results">No components found</span>
                {/if}
            </div>
        </div>
    {/if}
</div>

<style lang="scss">
  /* System 6 window used as the component catalog. */
  .component-drawer {
    position: fixed;
    top: 70px;
    right: 0;
    left: 0;
    z-index: 9999;
    display: flex;
    flex-direction: column;
    align-items: center;
    pointer-events: none;

    > * {
      pointer-events: auto;
    }
  }

  .button-toggle-drawer {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 7px 14px;
    background-color: var(--sb-accent);
    color: var(--sb-accent-text);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 3px 3px 0 var(--sb-shadow);
    font-family: var(--sb-font-display);
    font-size: calc(12px * var(--sb-font-scale));
    line-height: 16px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition: transform 100ms ease-out, background-color 100ms ease-out, color 100ms ease-out, border-color 100ms ease-out;

    &:hover {
      background-color: var(--sb-bg-raised);
      color: var(--sb-accent);
      border-color: var(--sb-accent);
    }

    &:active {
      transform: translate(1px, 1px);
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 2px;
    }
  }

  .drawer {
    position: absolute;
    top: 100%;
    right: 0;
    left: 0;
    box-sizing: border-box;
    width: min(600px, calc(100vw - 24px));
    margin: 10px auto 0;
    background-color: var(--sb-bg-primary);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 4px 4px 0 var(--sb-shadow);
  }

  .drawer-titlebar {
    display: flex;
    align-items: center;
    gap: 8px;
    box-sizing: border-box;
    height: 24px;
    padding: 0 6px 0 8px;
    background-color: var(--sb-titlebar-bg);
    color: var(--sb-titlebar-text);
    border-bottom: 1px solid var(--sb-border);
  }

  .drawer-caption {
    font-family: var(--sb-font-display);
    font-size: calc(12px * var(--sb-font-scale));
    line-height: 1;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .drawer-stripes {
    flex: 1 1 auto;
    min-width: 12px;
    height: 4px;
    background-image: repeating-linear-gradient(
            to right,
            var(--sb-titlebar-stripe) 0,
            var(--sb-titlebar-stripe) 1px,
            transparent 1px,
            transparent 4px
    );
    opacity: 0.55;
  }

  .drawer-close {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 16px;
    width: 16px;
    height: 16px;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    background-color: var(--sb-bg-secondary);
    color: var(--sb-text);
    cursor: pointer;
    transition: background-color 100ms ease-out, border-color 100ms ease-out, color 100ms ease-out;

    svg {
      display: block;
      width: 9px;
      height: 9px;
      pointer-events: none;
    }

    &:hover {
      background-color: var(--sb-danger);
      border-color: var(--sb-danger);
      color: var(--sb-bg-primary);
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 2px;
    }
  }

  .drawer-search {
    padding: 8px 8px 0;
  }

  .input-search {
    all: unset;
    box-sizing: border-box;
    display: block;
    width: 100%;
    padding: 6px 8px;
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    line-height: 16px;
    color: var(--sb-text);
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    transition: border-color 100ms ease-out, background-color 100ms ease-out;

    &::placeholder {
      color: var(--sb-text-muted);
    }

    &:focus {
      border-color: var(--sb-accent);
      background-color: var(--sb-bg-secondary);
      outline: none;
    }
  }

  .component-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 400px;
    overflow: auto;
    padding: 8px;

    &::-webkit-scrollbar {
      width: 8px;
      height: 8px;
    }

    &::-webkit-scrollbar-track {
      background-color: var(--sb-bg-inset);
    }

    &::-webkit-scrollbar-thumb {
      background-color: var(--sb-border-subtle);
      border: 1px solid var(--sb-bg-primary);
      border-radius: 0;
    }

    &::-webkit-scrollbar-thumb:hover {
      background-color: var(--sb-accent);
    }
  }

  .no-results {
    padding: 6px 4px;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: calc(11px * var(--sb-font-scale));
  }
</style>
