<script lang="ts">
    import {slide} from "svelte/transition";
    import {createEventDispatcher} from "svelte";
    import GenericSelect from "./GenericSelect.svelte";

    export let options: string[];
    export let values: string[];
    export let title: string;

    const dispatch = createEventDispatcher<{
        change: { values: string[] }
    }>();

    function handleOptionClick(o: string) {
        if (values.includes(o)) {
            values = values.filter(v => v !== o);
        } else {
            values = [...values, o]
        }
        dispatch("change", {values});
    }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<GenericSelect closeOnInternalClick={false}>
    <svelte:fragment slot="title">
        {title}
    </svelte:fragment>

    <svelte:fragment slot="options">
        {#each options as o}
            <div on:click={() => handleOptionClick(o)} class="option" class:active={values.includes(o)}
                 transition:slide|global={{ duration: 140 }}>
                <span>{o}</span>
            </div>
        {/each}
    </svelte:fragment>
</GenericSelect>

<style lang="scss">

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
