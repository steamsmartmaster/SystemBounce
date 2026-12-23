<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import CircleLoader from "../CircleLoader.svelte";

    export let title: string;
    export let disabled = false;
    export let secondary = false;
    export let inset = false;
    export let listenForEnter = false;
    export let loading = false;

    const dispatch = createEventDispatcher();

    function handleKeyDown(e: KeyboardEvent) {
        if (!listenForEnter) {
            return;
        }
        if (e.key === "Enter") {
            dispatch("click");
        }
    }
</script>

<svelte:window on:keydown={handleKeyDown}/>
<button class="button-setting" class:inset type="button" on:click={() => dispatch("click")} {disabled} class:secondary>
    {#if loading}
        <CircleLoader/>
    {/if}
    {title}
</button>

<style lang="scss">

  .button-setting {
    position: relative;
    border: 1px solid var(--sb-border);
    background-color: var(--sb-accent);
    color: var(--sb-accent-text);
    font-family: var(--sb-font-display);
    font-size: calc(19px * var(--sb-font-scale, 1));
    letter-spacing: 0.03em;
    line-height: 1.2;
    padding: 13px 18px;
    border-radius: 0;
    box-shadow: 2px 2px 0 var(--sb-shadow);
    transition: background-color 120ms ease-out, opacity 120ms ease-out, transform 120ms ease-out;

    &.inset {
      margin: 0 10px;
    }

    &.secondary {
      background-color: var(--sb-bg-secondary);
      color: var(--sb-text);
    }

    &:not([disabled]):hover {
      background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
      cursor: pointer;

      &.secondary {
        background-color: var(--sb-bg-raised);
      }
    }

    &:not([disabled]):active {
      transform: translate(2px, 2px);
      box-shadow: none;
    }

    &[disabled] {
      opacity: .5;
      box-shadow: 1px 1px 0 var(--sb-shadow);
    }
  }
</style>