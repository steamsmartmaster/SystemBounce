<script lang="ts">
    import {onMount, tick} from "svelte";
    import {getComponentSettings, setComponentSettings} from "../../../../integration/rest";
    import type {Alignment, ConfigurableSetting} from "../../../../integration/types";
    import TogglableSetting from "../../setting/TogglableSetting.svelte";

    export let name: string;
    export let id: string;
    export let alignment: Alignment;
    export let overlayOffset = 0;

    let element: HTMLElement | undefined;
    let configurable: ConfigurableSetting | undefined;

    let bottom = false;
    let marginLeft = 0;
    let componentHeight = 0;

    const SCREEN_EDGE_MARGIN = 10;

    $: alignment.horizontalAlignment,
        alignment.horizontalOffset,
        alignment.verticalAlignment,
        alignment.verticalOffset,
        updatePosition();

    async function updatePosition() {
        await tick();

        if (!element) {
            return;
        }

        const componentElement = element.parentElement;
        if (componentElement) {
            const componentBounds = componentElement.getBoundingClientRect();
            componentHeight = componentElement.offsetHeight;
            bottom = componentBounds.top + componentBounds.height / 2 < window.innerHeight / 2;
        }

        const bounding = element.getBoundingClientRect();

        if (bounding.right > window.innerWidth - SCREEN_EDGE_MARGIN) {
            marginLeft = window.innerWidth - SCREEN_EDGE_MARGIN - bounding.right;
        } else if (bounding.left < SCREEN_EDGE_MARGIN) {
            marginLeft = SCREEN_EDGE_MARGIN - bounding.left;
        } else {
            marginLeft = 0;
        }
    }

    async function handleSettingChange() {
        if (!configurable) {
            return;
        }

        await setComponentSettings(id, configurable);
    }

    async function loadSettings() {
        const settings = await getComponentSettings(id);
        settings.value = settings.value.filter(setting => setting.name !== "Alignment");
        configurable = settings;
    }

    onMount(() => {
        const resizeObserver = new ResizeObserver(updatePosition);

        resizeObserver.observe(element!);
        if (element?.parentElement) {
            resizeObserver.observe(element.parentElement);
        }

        window.addEventListener("resize", updatePosition);
        loadSettings();

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", updatePosition);
        };
    });
</script>

<div
        class="settings-wrapper"
        class:bottom
        style="--component-height: {componentHeight}px; --overlay-offset: {overlayOffset}px"
        bind:this={element}
>
    <div class="settings" style="transform: translateX({marginLeft}px)">
        {#if configurable !== undefined}
            <TogglableSetting
                    path="hud.components.{name}.{id}"
                    bind:setting={configurable}
                    on:change={handleSettingChange}
            >
                <div class="remove-component" slot="control" let:disable let:label>
                    <span>{label}</span>
                    <button
                            title="Remove component"
                            aria-label="Remove component"
                            on:click={disable}
                    >
                        <svg class="remove-glyph" viewBox="0 0 10 10" aria-hidden="true" focusable="false">
                            <path d="M2 2l6 6M8 2l-6 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/>
                        </svg>
                    </button>
                </div>
            </TogglableSetting>
        {/if}
    </div>
</div>

<style lang="scss">
  /* System 6 tool-window popover: double border, hard shadow, square tab. */
  .settings-wrapper {
    position: absolute;
    top: 0;
    left: 50%;
    transition: transform 140ms ease-out;
    transform: translateY(calc(-100% - 15px - var(--overlay-offset))) translateX(-50%);

    .settings {
      position: relative;
      z-index: 1;
      box-sizing: border-box;
      width: 232px;
      max-width: min(232px, calc(100vw - 20px));
      max-height: 350px;
      overflow: auto;
      padding: 6px 10px 8px;
      background-color: var(--sb-bg-primary);
      color: var(--sb-text);
      border: 1px solid var(--sb-border);
      border-radius: 0;
      outline: 1px solid var(--sb-border-subtle);
      outline-offset: -4px;
      box-shadow: 4px 4px 0 var(--sb-shadow);

      &::-webkit-scrollbar {
        width: 8px;
        height: 8px;
      }

      &::-webkit-scrollbar-track {
        background-color: var(--sb-bg-inset);
        border-left: 1px solid var(--sb-border-subtle);
      }

      &::-webkit-scrollbar-thumb {
        background-color: var(--sb-border-subtle);
        border: 1px solid var(--sb-bg-primary);
        border-radius: 0;
      }

      &::-webkit-scrollbar-thumb:hover {
        background-color: var(--sb-accent);
      }

      /* The root TogglableSetting header becomes the window title strip. */
      > :global(.setting) {
        padding: 0;
      }

      > :global(.setting > .head) {
        min-height: 18px;
        margin: 0 0 6px;
        padding: 2px 0 5px;
        border-bottom: 1px solid var(--sb-border);
        background-color: transparent;
      }

      > :global(.setting > .head.expanded) {
        margin-bottom: 4px;
      }
    }

    .remove-component {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      min-width: 0;

      > span {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        margin: 0;
        color: var(--sb-text);
        font-family: var(--sb-font-display);
        font-size: calc(11px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 14px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      button {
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

      .remove-glyph {
        display: block;
        width: 9px;
        height: 9px;
        pointer-events: none;
      }
    }

    .settings :global(.nested-settings) {
      border-left: 0;
      padding-left: 0;
      margin-top: 2px;
    }

    .settings :global(.nested-settings > .setting) {
      padding: 2px 0;
    }

    .settings :global(.nested-settings .head.expanded) {
      margin-bottom: 6px;
    }

    /* Square tab pointing at the selected component. */
    &::before,
    &::after {
      content: "";
      position: absolute;
      left: 50%;
      width: 8px;
      height: 8px;
      box-sizing: border-box;
      background-color: var(--sb-bg-primary);
      border: 1px solid var(--sb-border);
      border-radius: 0;
      opacity: 0;
      z-index: 2;
      pointer-events: none;
      transform: translateX(-50%);
      transition: opacity 100ms ease-out;
    }

    &::before {
      top: -4px;
    }

    &::after {
      bottom: -4px;
      opacity: 1;
    }

    &.bottom {
      transform: translateY(calc(var(--component-height) + 15px + var(--overlay-offset))) translateX(-50%);

      &::before {
        opacity: 1;
      }

      &::after {
        opacity: 0;
      }
    }
  }
</style>
