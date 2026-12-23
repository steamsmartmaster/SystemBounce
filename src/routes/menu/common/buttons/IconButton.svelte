<script lang="ts">
    import ToolTip from "../ToolTip.svelte";
    import {createEventDispatcher} from "svelte";

    export let title: string;
    export let icon: string;

    const dispatch = createEventDispatcher();
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="icon-button" on:click={() => dispatch("click")}>
    <ToolTip text={title}/>

    <div class="icon">
        <img src="img/menu/icon-{icon}.svg" alt={icon}>
    </div>
</div>

<style lang="scss">
  .icon-button {
    position: relative;
  }

  .icon {
    height: 54px;
    width: 54px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    background-color: var(--sb-accent);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 2px 2px 0 var(--sb-shadow);
    transition: background-color 120ms ease-out, transform 120ms ease-out;

    img {
      width: 26px;
      height: 26px;
    }

    &:hover {
      background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
    }

    &:active {
      transform: translate(2px, 2px);
      box-shadow: none;
    }
  }
</style>