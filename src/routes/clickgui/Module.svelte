<script lang="ts">
    import {onMount} from "svelte";
    import {
        getModuleSettings,
        setModuleSettings,
        setModuleEnabled,
    } from "../../integration/rest";
    import type {ConfigurableSetting} from "../../integration/types";
    import GenericSetting from "./setting/common/GenericSetting.svelte";
    import {fade} from "svelte/transition";
    import {description as descriptionStore, highlightModuleName} from "./clickgui_store";
    import {setItem} from "../../integration/persistent_storage";
    import {convertToSpacedString, spaceSeperatedNames} from "../../theme/theme_config";
    import {scaleFactor} from "./clickgui_store";

    export let name: string;
    export let enabled: boolean;
    export let description: string;
    export let aliases: string[];

    let moduleNameElement: HTMLElement;
    let configurable: ConfigurableSetting;
    const path = `clickgui.${name}`;
    let expanded = false;
    let hasSettings = false;

    onMount(async () => {
        await fetchModuleSettings();
        expanded = localStorage.getItem(path) === "true";
    });

    highlightModuleName.subscribe((m) => {
        if (name !== m) {
            return;
        }

        setTimeout(() => {
            if (!moduleNameElement) {
                return;
            }
            moduleNameElement.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });
        }, 150);
    });

    async function fetchModuleSettings() {
        configurable = await getModuleSettings(name);
        hasSettings = configurable.value.filter(v => v.name !== "Bind" && v.name !== "Hidden").length > 0;
    }

    async function updateModuleSettings() {
        await setModuleSettings(name, configurable);
        await fetchModuleSettings();
    }

    async function toggleModule() {
        await setModuleEnabled(name, !enabled);
    }

    function setDescription() {
        if (!moduleNameElement) return;

        const boundingRect = moduleNameElement.getBoundingClientRect();
        const y = (boundingRect.top + (moduleNameElement.clientHeight / 2)) * (2 / $scaleFactor);

        let moduleDescription = description;
        if (aliases.length > 0) {
            moduleDescription += ` (aka ${aliases.map(name => $spaceSeperatedNames ? convertToSpacedString(name) : name).join(", ")})`;
        }

        // If element is less than 300px from the right, display description on the left
        if (window.innerWidth - boundingRect.right > 300) {
            const x = boundingRect.right * (2 / $scaleFactor);
            descriptionStore.set({
                x,
                y,
                anchor: "right",
                description: moduleDescription
            });
        } else {
            const x = boundingRect.left * (2 / $scaleFactor);

            descriptionStore.set({
                x,
                y,
                anchor: "left",
                description: moduleDescription
            });
        }
    }

    async function toggleExpanded(e: MouseEvent) {
        e.stopPropagation();

        expanded = !expanded;
        await setItem(path, expanded.toString());
    }
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
        class="module"
        class:expanded
>
    <!-- svelte-ignore a11y-click-events-have-key-events -->
    <div
            class="name"
            class:has-settings={hasSettings}
            on:contextmenu|preventDefault={toggleExpanded}
            on:click={toggleModule}
            on:mouseenter={setDescription}
            on:mouseleave={() => descriptionStore.set(null)}
            bind:this={moduleNameElement}
            class:enabled
            class:highlight={name === $highlightModuleName}
    >
        <span class="label">{$spaceSeperatedNames ? convertToSpacedString(name) : name}</span>

        {#if hasSettings}
            <button
                    class="expand-arrow"
                    aria-label="Expand settings"
                    aria-expanded={expanded}
                    on:click={toggleExpanded}
            >
                <span class="expand-arrow-icon"></span>
            </button>
        {/if}
    </div>

    {#if expanded && configurable}
        <div class="settings" in:fade|global={{ duration: 140 }} out:fade|global={{ duration: 100 }}>
            {#each configurable.value as setting (setting.name)}
                <GenericSetting {path} bind:setting on:change={updateModuleSettings}/>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
  /* Square System 6 list row: hover fill, left accent bar + accent text when enabled. */
  .module {
    position: relative;

    .name {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      transition: background-color 120ms ease-out,
      color 120ms ease-out,
      border-color 120ms ease-out;

      color: var(--sb-text-muted);
      text-align: left;
      font-family: var(--sb-font-display);
      font-size: calc(12px * var(--sb-font-scale));
      font-weight: 500;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      position: relative;
      padding: 7px 9px;
      border-left: 3px solid transparent;

      &.has-settings {
        padding-right: 34px;
      }

      .label {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      &.highlight {
        outline: 1px solid var(--sb-accent);
        outline-offset: -2px;
        background-color: var(--sb-accent-soft);
        color: var(--sb-text);
      }

      &:hover {
        background-color: var(--sb-bg-raised);
        color: var(--sb-text);
        border-left-color: var(--sb-border);
      }

      &.enabled {
        color: var(--sb-accent);
        border-left-color: var(--sb-accent);
      }
    }

    .settings {
      background-color: var(--sb-bg-inset);
      border-top: 1px solid var(--sb-border-subtle);
      border-left: 3px solid var(--sb-border-subtle);
      padding: 2px 8px 4px 8px;
    }

    .expand-arrow {
      all: unset;
      position: absolute;
      top: 0;
      right: 0;
      width: 24px;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-left: 1px solid var(--sb-border-subtle);
      transition: background-color 120ms ease-out;

      &:hover {
        background-color: var(--sb-bg-secondary);
      }
    }

    .expand-arrow-icon {
      width: 10px;
      height: 10px;
      display: block;
      background-image: url("/img/clickgui/icon-settings-expand.svg");
      background-position: center;
      background-repeat: no-repeat;
      opacity: 0.55;
      transform: rotate(-90deg);
      transition: opacity 150ms ease-out, transform 150ms ease-out;
    }

    &.expanded .expand-arrow-icon {
      transform: rotate(0);
      opacity: 1;
    }
  }
</style>
