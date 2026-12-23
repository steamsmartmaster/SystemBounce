<script lang="ts">
    import type {Component} from "svelte";
    import {fly} from "svelte/transition";
    import {scaleFactor} from "../clickgui_store";

    type Tab = {
        title: string;
        content: Component;
    };

    let {tabs, activeTab = $bindable(0)} = $props<{
        tabs: Tab[];
        activeTab?: number;
    }>();

    const Active = $derived(tabs[activeTab]?.content);
</script>

<!-- A System 6 menu bar / window tab strip: square, 1px bordered, hard shadow. -->
<div class="tabs" transition:fly={{duration: 150, y: -8}}>
    <div class="available-tabs" style="--scale: {$scaleFactor / 2}">
        <span class="mark" aria-hidden="true"></span>
        {#each tabs as tab, index (tab.title)}
            <button
                    class="tab-button"
                    class:active={index === activeTab}
                    onclick={() => (activeTab = index)}
                    type="button"
                    aria-pressed={index === activeTab}
            >
                <span class="glyph" aria-hidden="true"></span>
                {tab.title}
            </button>
        {/each}
        <span class="stripes" aria-hidden="true"></span>
    </div>

    <div class="content">
        {#if Active}
            {@render Active()}
        {/if}
    </div>
</div>

<style lang="scss">
  .available-tabs {
    position: fixed;
    top: calc(15px * var(--scale));
    left: 50%;
    transform: translateX(-50%) scale(var(--scale));
    transform-origin: top center;
    display: flex;
    align-items: stretch;
    gap: 0;
    padding: 0;
    border: 1px solid var(--sb-border);
    border-radius: var(--sb-radius);
    background-color: var(--sb-titlebar-bg);
    color: var(--sb-titlebar-text);
    box-shadow: 3px 3px 0 var(--sb-shadow);
    z-index: 9999999999;
    overflow: hidden;
    font-family: var(--sb-font-display);
  }

  .mark {
    width: 11px;
    height: 11px;
    align-self: center;
    margin: 0 9px 0 10px;
    background-color: var(--sb-titlebar-accent);
    border: 1px solid var(--sb-border);
    box-shadow: inset 0 0 0 2px var(--sb-titlebar-bg);
    flex: 0 0 auto;
  }

  .tab-button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: transparent;
    color: var(--sb-text-muted);
    padding: 7px 14px;
    font-family: var(--sb-font-display);
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: 0.045em;
    text-transform: uppercase;
    border: 0;
    border-left: 1px solid var(--sb-border);
    border-radius: 0;
    cursor: pointer;
    transition: background-color 120ms ease-out, color 120ms ease-out;

    .glyph {
      width: 5px;
      height: 5px;
      background-color: currentColor;
      opacity: 0.55;
      transition: opacity 120ms ease-out;
    }

    &:hover {
      color: var(--sb-text);
      background-color: var(--sb-bg-secondary);
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: -3px;
    }

    &.active {
      color: var(--sb-accent-text);
      background-color: var(--sb-accent);
      border-left-color: var(--sb-border);

      .glyph {
        opacity: 1;
      }
    }
  }

  .stripes {
    width: 28px;
    align-self: stretch;
    margin: 6px 8px 6px 10px;
    border-left: 1px solid var(--sb-border);
    background-image: repeating-linear-gradient(
        to bottom,
        var(--sb-titlebar-stripe) 0,
        var(--sb-titlebar-stripe) 1px,
        transparent 1px,
        transparent 3px
    );
    opacity: 0.55;
  }

  .content {
    position: absolute;
    inset: 0;
  }
</style>
