<script lang="ts">
    import {slide} from "svelte/transition";
    import {createEventDispatcher} from "svelte";
    import GenericSelect from "./GenericSelect.svelte";

    export let options: string[];
    export let value: string;
    export let title: string;

    const dispatch = createEventDispatcher<{
        change: { value: string }
    }>();

    function handleOptionClick(o: string) {
        value = o;
        dispatch("change", {value: o});
    }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<GenericSelect closeOnInternalClick={true}>
    <span slot="title"><span class="title">{title}</span> {value}</span>

    <svelte:fragment slot="options">
        {#each options as o}
            <div on:click={() => handleOptionClick(o)} class="option" class:active={o === value}
                 transition:slide|global={{ duration: 140 }}>{o}</div>
        {/each}
    </svelte:fragment>
</GenericSelect>

<style lang="scss">

  .title {
    font-weight: 600;
  }

  .option {
    font-family: var(--sb-font-mono);
    font-weight: 500;
    color: var(--sb-text-muted);
    font-size: calc(17px * var(--sb-font-scale, 1));
    line-height: 1.25;
    padding: 10px 13px;
    border-bottom: 1px solid var(--sb-border-subtle);
    transition: color 100ms ease-out, background-color 100ms ease-out;

    &:last-child {
      border-bottom: none;
    }

    &:hover {
      color: var(--sb-text);
      background-color: var(--sb-bg-secondary);
    }

    &.active {
      color: var(--sb-accent);
      background-color: var(--sb-accent-soft);
      box-shadow: inset 3px 0 0 var(--sb-accent);
    }
  }
</style>
