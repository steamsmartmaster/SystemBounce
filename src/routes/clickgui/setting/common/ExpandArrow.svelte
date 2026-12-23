<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let expanded: boolean;

    const dispatch = createEventDispatcher();

    function handleClick() {
        expanded = !expanded;
        dispatch("click");
    }
</script>

<!-- svelte-ignore a11y_consider_explicit_label -->
<button class="arrow" class:expanded on:click={handleClick}
></button>

<style lang="scss">
  @use "../../icon-settings-expand" as *;

  .arrow {
    flex: 0 0 auto;
    width: 18px;
    height: 18px;
    margin-left: 8px;
    position: relative;
    cursor: pointer;
    background-color: transparent;
    border: 1px solid transparent;
    border-radius: 0;
    padding: 0;

    &:hover {
      background-color: var(--sb-bg-raised);
      border-color: var(--sb-border-subtle);
    }

    &::after {
      @include icon-settings-expand($size: 9px, $right: 4px);
    }

    &.expanded::after {
      transform: translateY(calc(-50% - 1px)) rotate(0);
      opacity: 1;
    }
  }
</style>
