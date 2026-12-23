<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import {fly} from "svelte/transition";
    import TitleButtonIcon from "./TitleButtonIcon.svelte";

    export let title: string;
    export let icon: string;
    export let index: number;

    let hovered = false;

    const dispatch = createEventDispatcher();
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<!-- svelte-ignore a11y-click-events-have-key-events -->
<div class="main-button" on:mouseenter={() => { hovered = true; dispatch("mouseenter"); }} on:mouseleave={() => hovered = false} on:click={() => hovered = false}
     on:click={() => dispatch("click")}
     in:fly|global={{duration: 180, x: -40, delay: index * 25}}>
    <div class="icon">
        <TitleButtonIcon {icon} />
    </div>

    <div class="title">{title}</div>

    <div class="wrapped-content">
        <slot parentHovered={hovered}/>
    </div>
</div>

<style lang="scss">

  .main-button {
    position: relative;
    background-color: var(--sb-bg-secondary);
    border: 1px solid var(--sb-border);
    box-shadow: inset 4px 0 0 var(--sb-accent), 4px 4px 0 var(--sb-shadow);
    width: 620px;
    padding: 18px 20px 18px 24px;
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr) max-content;
    align-items: center;
    cursor: pointer;
    border-radius: 0;
    column-gap: 20px;
    transition: background-color 120ms ease-out, border-color 120ms ease-out;

    &:hover {
      background-color: var(--sb-accent);
      border-color: var(--sb-border);
      box-shadow: inset 4px 0 0 var(--sb-accent-text), 4px 4px 0 var(--sb-shadow);

      .icon {
        background-color: var(--sb-accent-text);
        color: var(--sb-accent);
        border-color: var(--sb-accent-text);
      }

      .title {
        color: var(--sb-accent-text);
      }
    }

    &:active {
      transform: translate(2px, 2px);
      box-shadow: inset 4px 0 0 var(--sb-accent-text), 1px 1px 0 var(--sb-shadow);
    }
  }

  .icon {
    background-color: var(--sb-accent);
    color: var(--sb-accent-text);
    border: 1px solid var(--sb-border);
    width: 64px;
    height: 64px;
    border-radius: 0;
    transition: background-color 120ms ease-out, color 120ms ease-out, border-color 120ms ease-out;
    display: flex;
    align-items: center;
    justify-content: center;

    :global(.title-button-icon) {
      width: 34px;
      height: 34px;
    }
  }

  .title {
    font-family: var(--sb-font-display);
    font-size: calc(29px * var(--sb-font-scale));
    line-height: 1.1;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--sb-text);
    transition: color 120ms ease-out;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .wrapped-content {
    display: flex;
    align-items: center;
  }
</style>
