<script lang="ts">
    import type {Component, Snippet} from "svelte";

    interface Props {
        tabs: Tab[];
        activeTab?: number;
        onChangeTab?: (activeTab: number) => void | Promise<void>;
    }

    type Content = Component | Snippet;

    type SubTab = {
        title: string;
        content: Content;
    };

    type Tab = {
        title: string;
        icon: string;
        content: Content | SubTab[];
    };

    let availableTabsElement = $state<HTMLElement | undefined>();
    let activeSubTabs = $state<Record<number, number>>({});

    let {tabs, activeTab = $bindable(0), onChangeTab}: Props = $props();

    let subTabs = $derived(tabs[activeTab]?.content ?? []) as SubTab[];

    const ActiveContent = $derived.by(() => {
        const content = tabs[activeTab]?.content;

        if (Array.isArray(content)) {
            if (content.length === 0) {
                return undefined;
            }

            const activeSubTab = activeSubTabs[activeTab] ?? 0;
            return content[Math.min(activeSubTab, content.length - 1)]?.content;
        }

        return content;
    });

    function setActiveTab(i: number) {
        activeTab = i;
        onChangeTab?.(activeTab);
    }

    function setActiveSubTab(i: number) {
        activeSubTabs[activeTab] = i;
    }
</script>

<div class="tabs">
    <div class="available-tabs" bind:this={availableTabsElement}>
        {#each tabs as {title, icon}, index}
            <button
                    class="tab-button"
                    class:active={index === activeTab}
                    onclick={() => setActiveTab(index)}
                    type="button"
            >
                <img class="icon" src="img/menu/altmanager/{icon}" alt={title}>
                <span>{title}</span>
            </button>
        {/each}
    </div>

    <div style="width: {availableTabsElement?.clientWidth}px">
        {#if Array.isArray(tabs[activeTab]?.content)}
            <div class="available-sub-tabs">
                {#each subTabs as subTab, index (subTab.title)}
                    <button
                            class="sub-tab-button"
                            class:active={index === (activeSubTabs[activeTab] ?? 0)}
                            onclick={() => setActiveSubTab(index)}
                            type="button"
                    >
                        {subTab.title}
                    </button>
                {/each}
            </div>
        {/if}

        <div class="content">
            {#if ActiveContent}
                <ActiveContent/>
            {/if}
        </div>
    </div>
</div>

<style lang="scss">

  .available-tabs {
    display: flex;
    align-items: stretch;
    border-bottom: 1px solid var(--sb-border);
  }

  .tab-button {
    font-family: var(--sb-font-display);
    font-size: calc(16px * var(--sb-font-scale, 1));
    letter-spacing: 0.04em;
    text-transform: uppercase;
    background-color: var(--sb-bg-secondary);
    color: var(--sb-text-muted);
    padding: 9px 12px;
    border: 1px solid var(--sb-border);
    border-bottom: none;
    border-radius: 0;
    flex: 1 1 0;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    column-gap: 6px;
    cursor: pointer;
    position: relative;
    transition: background-color 120ms ease-out, color 120ms ease-out;

    & + .tab-button {
      margin-left: -1px;
    }

    .icon {
      height: 28px;
      width: 28px;
      padding: 3px;
      object-fit: contain;
      background-color: var(--sb-bg-raised);
      border: 1px solid var(--sb-border-subtle);
      flex: 0 0 auto;
    }

    &:hover {
      background-color: var(--sb-bg-raised);
      color: var(--sb-text);
    }

    &.active {
      background-color: var(--sb-accent);
      color: var(--sb-accent-text);
      border-color: var(--sb-border);
      z-index: 1;
    }
  }

  .available-sub-tabs {
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    overflow: hidden;
    margin-top: 12px;
    display: flex;
  }

  .sub-tab-button {
    all: unset;
    box-sizing: border-box;
    flex: 1;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-display);
    font-size: calc(14px * var(--sb-font-scale, 1));
    letter-spacing: 0.04em;
    text-transform: uppercase;
    text-align: center;
    padding: 8px 12px;
    border-right: 1px solid var(--sb-border-subtle);
    cursor: pointer;
    transition: background-color 120ms ease-out, color 120ms ease-out;

    &:last-child {
      border-right: none;
    }

    &:hover {
      background-color: var(--sb-bg-raised);
      color: var(--sb-text);
    }

    &.active {
      background-color: var(--sb-accent);
      color: var(--sb-accent-text);
    }
  }

  .content {
    margin-top: 16px;
  }
</style>
