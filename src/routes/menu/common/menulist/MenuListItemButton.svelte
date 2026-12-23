<script lang="ts">
    import ToolTip from "../ToolTip.svelte";
    import {createEventDispatcher} from "svelte";

    export let title: string;
    export let icon: string;

    const dispatch = createEventDispatcher();
</script>

<button class="button" type="button" aria-label={title} on:click={() => dispatch("click")}>
    <ToolTip text={title}/>
    <img class="icon" src="img/menu/icon-{icon}.svg" alt={icon}>
</button>

<style lang="scss">
  .button {
    background-color: var(--sb-accent);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 1px 1px 0 var(--sb-shadow);
    cursor: pointer;
    position: relative;
    width: 36px;
    height: 36px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 120ms ease-out, transform 120ms ease-out;
    margin-left: 8px;

    &:hover {
      background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
    }

    &:active {
      transform: translate(1px, 1px);
      box-shadow: none;
    }
  }

  .icon {
    height: 18px;
    width: 18px;
    display: block;
  }
</style>
