<script lang="ts">
    import type {ConfigurableSetting, Module} from "../../integration/types";
    import {getModuleSettings, setModuleEnabled} from "../../integration/rest";
    import {listen} from "../../integration/ws";
    import type {ClickGuiValueChangeEvent, KeyboardKeyEvent, ModuleToggleEvent} from "../../integration/events";
    import {highlightModuleName} from "./clickgui_store";
    import {onMount} from "svelte";
    import {convertToSpacedString, spaceSeperatedNames} from "../../theme/theme_config";
    import {isClickGuiScreen} from "../../util/utils";
    import {escapeLayer} from "../../integration/escape";

    export let modules: Module[];

    let resultElements: HTMLElement[] = [];
    let searchContainerElement: HTMLElement;
    let autoFocus: boolean = true
    let searchInputElement: HTMLElement;
    let query: string;
    let filteredModules: Module[] = [];
    let selectedIndex = 0;
    let hasFocus = false;

    type SearchableModule = {
        raw: Module;
        lowerName: string;
        lowerAliases: string[];
    };

    // Cache lowercase names/aliases to avoid repeated toLowerCase() per keystroke.
    let searchableModules: SearchableModule[] = [];
    $: searchableModules = modules.map(m => ({
        raw: m,
        lowerName: m.name.toLowerCase(),
        lowerAliases: m.aliases.map(a => a.toLowerCase()),
    }));

    function reset() {
        filteredModules = [];
        query = "";
        $highlightModuleName = null;
    }

    const layer = escapeLayer(reset);
    $: layer.setOpen(!!query);

    function filterModules(resetIndex: boolean) {
        if (!query) {
            reset();
            return;
        }

        if (resetIndex) {
            selectedIndex = 0;
        }

        const pureQuery = query.toLowerCase().replaceAll(" ", "");

        filteredModules = searchableModules.filter(({ raw, lowerName, lowerAliases }) => {
            return lowerName.includes(pureQuery)
                || lowerAliases.some(a => a.includes(pureQuery));
        }).map(it => it.raw);
    }

    async function handleKeyDown(e: KeyboardKeyEvent) {
        if (!isClickGuiScreen(e.screen)) {
            return;
        }

        if (filteredModules.length === 0 || e.action === 0) {
            return;
        }

        switch (e.key) {
            case "key.keyboard.down":
                selectedIndex = (selectedIndex + 1) % filteredModules.length;
                break;
            case "key.keyboard.up":
                selectedIndex =
                    (selectedIndex - 1 + filteredModules.length) %
                    filteredModules.length;
                break;
            case "key.keyboard.enter":
                await toggleModule(
                    filteredModules[selectedIndex].name,
                    !filteredModules[selectedIndex].enabled,
                );
                break;
            case "key.keyboard.tab":
                const m = filteredModules[selectedIndex]?.name;
                if (m) {
                    $highlightModuleName = m;
                }
                break;
        }

        resultElements[selectedIndex]?.scrollIntoView({
            behavior: "instant",
            block: "nearest",
        });
    }

    function handleBrowserKeyDown(e: KeyboardEvent) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Tab") {
            e.preventDefault();
        }
    }

    async function toggleModule(name: string, enabled: boolean) {
        await setModuleEnabled(name, enabled);
    }

    function handleWindowClick(e: MouseEvent) {
        if (!searchContainerElement.contains(e.target as Node) && !hasFocus) {
            reset();
        }
    }

    function handleMouseOut() {
        hasFocus = false;
        reset();
    }

    function handleWindowKeyDown() {
        if (document.activeElement !== document.body) {
            return;
        }

        if (autoFocus) {
            searchInputElement.focus();
        }
    }

    function applyValues(configurable: ConfigurableSetting) {
        autoFocus = configurable.value.find(v => v.name === "SearchBarAutoFocus")?.value as boolean ?? true;
    }

    onMount(async () => {
        const clickGuiSettings = await getModuleSettings("ClickGUI");
        applyValues(clickGuiSettings);

        if (autoFocus) {
            searchInputElement.focus();
        }
    });

    listen("moduleToggle", (e: ModuleToggleEvent) => {
        const mod = modules.find((m) => m.name === e.moduleName);
        if (!mod) {
            return;
        }
        mod.enabled = e.enabled;

        // Refilter modules to update enabled state
        filterModules(false);
    });

    listen("keyboardKey", handleKeyDown);

    listen("clickGuiValueChange", (e: ClickGuiValueChangeEvent) => {
        applyValues(e.configurable);
    });
</script>

<svelte:window on:click={handleWindowClick} on:keydown={handleWindowKeyDown} on:contextmenu={handleWindowClick}/>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
        class="search"
        class:has-results={query}
        class:has-focus={hasFocus}
        bind:this={searchContainerElement}
        on:mouseenter={() => hasFocus = true}
        on:mouseleave={handleMouseOut}
>
    <div class="search-row">
        <span class="search-glyph" aria-hidden="true"></span>
        <input
                type="text"
                class="search-input"
                placeholder="Search"
                spellcheck="false"
                bind:value={query}
                bind:this={searchInputElement}
                on:input={() => filterModules(true)}
                on:keydown={handleBrowserKeyDown}
        />
    </div>

    {#if query}
        <div class="results">
            {#if filteredModules.length > 0}
                {#each filteredModules as {name, enabled, aliases}, index (name)}
                    <!-- svelte-ignore a11y-click-events-have-key-events -->
                    <!-- svelte-ignore a11y-no-static-element-interactions -->
                    <div
                            class="result"
                            class:enabled
                            on:click={() => toggleModule(name, !enabled)}
                            on:contextmenu|preventDefault={() => $highlightModuleName = name}
                            class:selected={selectedIndex === index}
                            bind:this={resultElements[index]}
                    >
                        <div class="module-name">
                            {$spaceSeperatedNames ? convertToSpacedString(name) : name}
                        </div>
                        <div class="aliases">
                            {#if aliases.length > 0}
                                (aka {aliases.map(name => $spaceSeperatedNames ? convertToSpacedString(name) : name).join(", ")})
                            {/if}
                        </div>
                    </div>
                {/each}
            {:else}
                <div class="placeholder">No modules found</div>
            {/if}
        </div>
    {/if}
</div>

<style lang="scss">
  /* System 6 command/search window: square bordered frame + hard offset shadow. */
  .search {
    position: fixed;
    left: 50%;
    top: 70px;
    transform: translateX(-50%);
    background-color: var(--sb-bg-primary);
    width: 600px;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    overflow: hidden;
    box-shadow: 3px 3px 0 var(--sb-shadow);

    &:focus-within,
    &.has-focus {
      z-index: 9999999999;
    }

    &:focus-within {
      border-color: var(--sb-accent);
    }
  }

  .search-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px;
    padding: 0 8px;
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border-subtle);
    transition: border-color 120ms ease-out;
  }

  .search:focus-within .search-row {
    border-color: var(--sb-accent);
  }

  .search-glyph {
    flex: 0 0 auto;
    width: 8px;
    height: 8px;
    background-color: var(--sb-accent);
    border: 1px solid var(--sb-border);
  }

  .results {
    border-top: 1px solid var(--sb-border);
    padding: 4px;
    max-height: 250px;
    overflow: auto;
    background-color: var(--sb-bg-primary);

    .result {
      font-family: var(--sb-font-mono);
      font-size: calc(12px * var(--sb-font-scale));
      padding: 6px 8px;
      cursor: pointer;
      display: grid;
      grid-template-columns: max-content 1fr max-content;
      border: 1px solid transparent;
      transition: background-color 100ms ease-out, border-color 100ms ease-out;

      .module-name {
        font-family: var(--sb-font-display);
        font-size: calc(12px * var(--sb-font-scale));
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--sb-text-muted);
        transition: color 100ms ease-out;
      }

      &.enabled {
        .module-name {
          color: var(--sb-accent);
        }
      }

      .aliases {
        font-family: var(--sb-font-mono);
        font-size: calc(11px * var(--sb-font-scale));
        color: var(--sb-text-muted);
        margin-left: 8px;
        align-self: center;
      }

      &.selected {
        background-color: var(--sb-accent-soft);
        border-color: var(--sb-accent);

        .module-name {
          color: var(--sb-accent);
        }
      }

      &:hover {
        background-color: var(--sb-bg-raised);
        border-color: var(--sb-border-subtle);

        .module-name {
          color: var(--sb-text);
        }

        &::after {
          content: "Right-click to locate";
          color: var(--sb-text-muted);
          font-family: var(--sb-font-mono);
          font-size: calc(10px * var(--sb-font-scale));
          white-space: nowrap;
          margin-left: 8px;
          align-self: center;
        }
      }
    }

    .placeholder {
      color: var(--sb-text-muted);
      font-family: var(--sb-font-mono);
      font-size: calc(12px * var(--sb-font-scale));
      padding: 8px;
    }
  }

  .search-input {
    padding: 7px 0;
    background-color: transparent;
    border: none;
    outline: none;
    font-family: var(--sb-font-mono);
    font-size: calc(13px * var(--sb-font-scale));
    color: var(--sb-text);
    width: 100%;
    min-width: 0;

    &::placeholder {
      font-family: var(--sb-font-display);
      font-size: calc(11px * var(--sb-font-scale));
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--sb-text-muted);
    }
  }
</style>
