<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import {itemTextureUrl} from "../../../../integration/rest";

    const dispatch = createEventDispatcher<{
        toggle: { value: string, enabled: boolean }
    }>();

    export let value: string;
    export let name: string;
    export let icon: string | undefined;
    export let enabled: boolean;
    // NOTE: It would be better if enabled state handling was performed by a wrapper element.
    export let showEnabledState = true;
    export let grayscale = false;

    let showingFallbackImage = false;

    function showFallbackIcon(event: Event) {
        const img = event.currentTarget as HTMLImageElement;

        showingFallbackImage = true;
        img.src = itemTextureUrl("minecraft:grass_block");
    }
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<!-- svelte-ignore a11y-click-events-have-key-events -->
<div class="item" on:click={() => dispatch("toggle", {enabled: !enabled, value: value})}>
    {#if icon}
        <img class="icon" class:grayscale={grayscale || showingFallbackImage} src="{icon}" alt={value}
             on:error={showFallbackIcon}/>
    {/if}
    <div class="name">{name}</div>
    <slot/>
    {#if showEnabledState}
        <div class="tick">
            {#if enabled}
                <img src="img/clickgui/icon-tick-checked.svg" alt="enabled">
            {:else}
                <img src="img/clickgui/icon-tick.svg" alt="disabled">
            {/if}
        </div>
    {/if}
</div>

<style lang="scss">

  .item {
    display: flex;
    align-items: center;
    column-gap: 6px;
    margin: 2px 4px 2px 0;
    padding: 2px 4px;
    border: 1px solid transparent;
    border-radius: 0;
    cursor: pointer;

    &:hover {
      background-color: var(--sb-bg-raised);
      border-color: var(--sb-border-subtle);
    }
  }

  .icon {
    height: 22px;
    width: 22px;

    &.grayscale {
      filter: grayscale(1);
    }
  }

  .name {
    flex: 1;
    min-width: 0;
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    color: var(--sb-text);
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
  }

  .tick {
    display: flex;
  }
</style>
