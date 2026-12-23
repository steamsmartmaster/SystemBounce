<script lang="ts">
    import {onMount, tick} from "svelte";
    import type {Module as TModule} from "../../integration/types";
    import {listen} from "../../integration/ws";
    import Module from "./Module.svelte";
    import type {KeyboardKeyEvent, ModuleToggleEvent} from "../../integration/events";
    import {fade} from "svelte/transition";
    import {
        gridSize,
        highlightModuleName,
        maxPanelZIndex,
        scaleFactor,
        showGrid,
        snappingEnabled
    } from "./clickgui_store";
    import {setItem} from "../../integration/persistent_storage";

    export let category: string;
    export let modules: TModule[] = [];
    export let panelIndex: number;
    export let icon: string | undefined = undefined;

    let panelElement: HTMLElement;
    let modulesElement: HTMLElement;
    let contentElement: HTMLElement;
    let expandButtonElement: HTMLElement;

    let moving = false;
    let offsetX = 0;
    let offsetY = 0;
    let isClosing = false;

    let scrollPositionSaveTimeout: number | undefined;

    const panelConfig = loadPanelConfig();

    const savedScrollTop = panelConfig.scrollTop;
    const scrollRestorer = new ResizeObserver(() => {
        modulesElement.scrollTo({top: savedScrollTop, behavior: "instant"});
    });

    let ignoreGrid = false;

    interface PanelConfig {
        top: number;
        left: number;
        expanded: boolean;
        scrollTop: number;
        zIndex: number;
    }

    function showFallbackIcon(event: Event) {
        (event.currentTarget as HTMLImageElement).src = "img/clickgui/icon-client.svg";
    }

    function clamp(number: number, min: number, max: number) {
        return Math.max(min, Math.min(number, max));
    }

    function loadPanelConfig(): PanelConfig {
        const localStorageItem = localStorage.getItem(
            `clickgui.panel.${category}`,
        );

        if (!localStorageItem) {
            return {
                top: panelIndex * 50 + 20,
                left: 20,
                expanded: false,
                scrollTop: 0,
                zIndex: 0
            };
        } else {
            const config: PanelConfig = JSON.parse(localStorageItem);

            // Migration
            if (!config.zIndex) {
                config.zIndex = 0;
            }

            if (config.zIndex > $maxPanelZIndex) {
                $maxPanelZIndex = config.zIndex;
            }

            return config;
        }
    }

    async function savePanelConfig() {
        await setItem(
            `clickgui.panel.${category}`,
            JSON.stringify(panelConfig),
        );
    }

    function fixPosition() {
        panelConfig.left = clamp(panelConfig.left, 0, document.documentElement.clientWidth * (2 / $scaleFactor) - panelElement.offsetWidth);
        panelConfig.top = clamp(panelConfig.top, 0, document.documentElement.clientHeight * (2 / $scaleFactor) - panelElement.offsetHeight);
    }

    function onMouseDown(e: MouseEvent) {
        if (e.button !== 0 && e.button !== 1) return;

        moving = true;
        offsetX = e.clientX * (2 / $scaleFactor) - panelConfig.left;
        offsetY = e.clientY * (2 / $scaleFactor) - panelConfig.top;
        panelConfig.zIndex = ++$maxPanelZIndex;

        $showGrid = $snappingEnabled && !expandButtonElement.contains(e.target as HTMLElement);
    }

    function onMouseMove(e: MouseEvent) {
        if (moving) {
            const newLeft = (e.clientX * (2 / $scaleFactor) - offsetX);
            const newTop = (e.clientY * (2 / $scaleFactor) - offsetY);

            panelConfig.left = snapToGrid(newLeft);
            panelConfig.top = snapToGrid(newTop);

            fixPosition();
        }
    }

    function onMouseUp() {
        if (moving) {
            savePanelConfig();
        }
        moving = false;
        $showGrid = false;
    }

    async function toggleExpanded() {
        panelConfig.expanded = !panelConfig.expanded;

        savePanelConfig();

        // The module list has no max-height animation (System 6 motion rules), so wait
        // for the DOM update and clamp immediately instead of on transitionend.
        await tick();

        const {left, top} = panelConfig;

        fixPosition();

        if (panelConfig.left !== left || panelConfig.top !== top) {
            savePanelConfig();
        }
    }

    /**
     * Kept for safety: if any layout transition fires on the module list, clamp then too.
     */
    function handleModulesTransitionEnd(e: TransitionEvent) {
        if (e.target !== modulesElement || e.propertyName !== "max-height") {
            return;
        }

        const {left, top} = panelConfig;

        fixPosition();

        if (panelConfig.left !== left || panelConfig.top !== top) {
            savePanelConfig();
        }
    }

    function handleModulesScroll() {
        if (isClosing) {
            return;
        }

        panelConfig.scrollTop = modulesElement.scrollTop;

        if (scrollPositionSaveTimeout !== undefined) {
            clearTimeout(scrollPositionSaveTimeout);
        }
        scrollPositionSaveTimeout = setTimeout(() => {
            savePanelConfig();
        }, 500)
    }

    function stopRestoringScroll() {
        scrollRestorer.disconnect();
    }

    highlightModuleName.subscribe((name) => {
        const highlightModule = modules.find(
            (m) => m.name === name,
        );
        if (highlightModule) {
            panelConfig.zIndex = ++$maxPanelZIndex;
            panelConfig.expanded = true;
            savePanelConfig();
        }
    });

    listen("moduleToggle", (e: ModuleToggleEvent) => {
        const moduleName = e.moduleName;
        const moduleEnabled = e.enabled;

        const mod = modules.find((m) => m.name === moduleName);
        if (!mod) return;

        mod.enabled = moduleEnabled;
        modules = modules;
    });

    onMount(() => {
        scrollRestorer.observe(contentElement);

        return stopRestoringScroll;
    });

    listen("keyboardKey", (e: KeyboardKeyEvent) => {
        if (e.key === "key.keyboard.left.shift") {
            ignoreGrid = e.action === 1;
        }
    });

    function snapToGrid(value: number): number {
        if (ignoreGrid || !$snappingEnabled) return value;

        return Math.round(value / $gridSize) * $gridSize;
    }
</script>

<svelte:window on:mouseup={onMouseUp} on:mousemove={onMouseMove}/>

<div
        class="panel"
        style="left: {panelConfig.left}px; top: {panelConfig.top}px; z-index: {panelConfig.zIndex};"
        bind:this={panelElement}
        transition:fade|global={{duration: 150}}
        on:outrostart={() => isClosing = true}
>
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div
            class="title"
            on:mousedown={onMouseDown}
            on:contextmenu|preventDefault={toggleExpanded}
    >
        <span class="title-mark" aria-hidden="true"></span>
        <img
                class="icon"
                src={icon ?? `img/clickgui/icon-${category.toLowerCase()}.svg`}
                alt="icon"
                on:error={showFallbackIcon}
        />
        <span class="category">{category}</span>
        <span class="title-stripes" aria-hidden="true"></span>

        <!-- svelte-ignore a11y_consider_explicit_label -->
        <button class="expand-toggle" on:click={toggleExpanded} bind:this={expandButtonElement}>
            <div class="icon" class:expanded={panelConfig.expanded}></div>
        </button>
    </div>

    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div
            class="modules"
            class:expanded={panelConfig.expanded}
            on:scroll={handleModulesScroll}
            on:wheel|passive={stopRestoringScroll}
            on:mousedown={stopRestoringScroll}
            on:transitionend={handleModulesTransitionEnd}
            bind:this={modulesElement}
    >
        <div class="modules-content" bind:this={contentElement}>
            <slot>
                {#each modules as {name, enabled, description, aliases} (name)}
                    <Module {name} {enabled} {description} {aliases}/>
                {/each}
            </slot>
        </div>
    </div>
</div>

<style lang="scss">
  /* System 6 tool window: solid surface, 1px hard border, square corners, hard offset shadow. */
  .panel {
    border: 1px solid var(--sb-border);
    border-radius: 0;
    width: 250px;
    position: absolute;
    overflow: hidden;
    background-color: var(--sb-bg-primary);
    box-shadow: 4px 4px 0 var(--sb-shadow);
    will-change: transform;
    transition: none;
    user-select: none;
  }

  .title {
    display: flex;
    align-items: center;
    gap: 6px;
    background-color: var(--sb-titlebar-bg);
    border-bottom: 1px solid var(--sb-border);
    padding: 5px 6px 5px 7px;
    cursor: grab;

    &:active {
      cursor: grabbing;
    }

    .title-mark {
      // The category icon itself sits on an accent tile; the separate square
      // mark would be redundant noise in a System 6 title bar.
      display: none;
    }

    .icon {
      flex: 0 0 auto;
      width: 18px;
      height: 18px;
      padding: 2px;
      box-sizing: border-box;
      object-fit: contain;
      background-color: var(--sb-accent);
      border: 1px solid var(--sb-border);
    }

    .category {
      flex: 0 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--sb-font-display);
      font-size: calc(12px * var(--sb-font-scale));
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--sb-titlebar-text);
    }

    .title-stripes {
      flex: 1 1 auto;
      min-width: 10px;
      height: 4px;
      background-image: repeating-linear-gradient(
              to bottom,
              var(--sb-titlebar-stripe) 0,
              var(--sb-titlebar-stripe) 1px,
              transparent 1px,
              transparent 2px
      );
    }
  }

  .modules {
    scroll-behavior: smooth;
    max-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    background-color: var(--sb-bg-primary);

    &.expanded {
      max-height: 545px;
    }

    &::-webkit-scrollbar {
      width: 8px;
      height: 8px;
    }

    &::-webkit-scrollbar-track {
      background-color: var(--sb-bg-inset);
      border-left: 1px solid var(--sb-border-subtle);
    }

    &::-webkit-scrollbar-thumb {
      background-color: var(--sb-border);
      border: 1px solid var(--sb-bg-inset);
      border-radius: 0;
    }

    &::-webkit-scrollbar-thumb:hover {
      background-color: var(--sb-accent);
    }
  }

  .modules-content {
    padding: 4px;
  }

  .expand-toggle {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    padding: 0;
    background-color: var(--sb-bg-secondary);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    cursor: pointer;
    transition: background-color 120ms ease-out, border-color 120ms ease-out;

    &:hover {
      background-color: var(--sb-bg-raised);
      border-color: var(--sb-accent);
    }

    .icon {
      height: 10px;
      width: 10px;
      position: relative;

      &::before {
        content: "";
        position: absolute;
        background-color: var(--sb-text);
        transition: transform 150ms ease-out;
        top: 0;
        left: 50%;
        width: 1px;
        height: 100%;
        margin-left: -0.5px;
      }

      &::after {
        content: "";
        position: absolute;
        background-color: var(--sb-text);
        transition: transform 150ms ease-out;
        top: 50%;
        left: 0;
        width: 100%;
        height: 1px;
        margin-top: -0.5px;
      }

      &.expanded {
        &::before {
          transform: rotate(90deg);
        }

        &::after {
          transform: rotate(180deg);
        }
      }
    }
  }
</style>
