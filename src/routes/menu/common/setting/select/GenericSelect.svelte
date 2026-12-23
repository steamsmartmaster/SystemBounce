<script lang="ts">
    import {fade} from "svelte/transition";
    import {escapeLayer} from "../../../../../integration/escape";

    export let closeOnInternalClick: boolean;

    let expanded = false;
    let selectElement: HTMLElement;
    let headerElement: HTMLElement;

    function handleWindowClick(e: MouseEvent) {
        if (!selectElement.contains(e.target as Node)) {
            expanded = false;
        }
    }

    function handleSelectClick(e:MouseEvent) {
        if (closeOnInternalClick) {
            expanded = !expanded;
        } else {
            if (!expanded) {
                expanded = true;
            } else {
                expanded = !headerElement.contains(e.target as Node);
            }
        }
    }

    const layer = escapeLayer(() => expanded = false);
    $: layer.setOpen(expanded);
</script>

<svelte:window on:click={handleWindowClick}/>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="select" class:expanded bind:this={selectElement} on:click={handleSelectClick}>
    <div class="header" bind:this={headerElement}>
        <span class="title">
            <slot name="title"/>
        </span>
        <img src="img/menu/icon-select-arrow.svg" alt="expand">
    </div>
    {#if expanded}
        <div class="options" transition:fade|global={{ duration: 140 }}>
            <slot name="options"></slot>
        </div>
    {/if}
</div>

<style lang="scss">

  .select {
    cursor: pointer;
    min-width: 260px;
    position: relative;
  }

  .header {
    background-color: var(--sb-accent);
    border: 1px solid var(--sb-border);
    box-shadow: 2px 2px 0 var(--sb-shadow);
    padding: 10px 12px;
    display: flex;
    column-gap: 10px;
    align-items: center;
    justify-content: space-between;
    border-radius: 0;
    transition: background-color 120ms ease-out;

    &:hover {
      background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
    }

    .title {
      color: var(--sb-accent-text);
      font-family: var(--sb-font-mono);
      font-size: calc(17px * var(--sb-font-scale, 1));
      font-weight: 500;
      line-height: 1.2;
    }

    img {
      width: 16px;
      height: 16px;
      flex: 0 0 auto;
    }
  }

  .options {
    position: absolute;
    z-index: 1000;
    width: 100%;
    box-sizing: border-box;
    border: 1px solid var(--sb-border);
    border-top: none;
    box-shadow: 3px 3px 0 var(--sb-shadow);
    border-radius: 0;
    max-height: 280px;
    overflow: auto;
    background-color: var(--sb-bg-raised);
  }
</style>
