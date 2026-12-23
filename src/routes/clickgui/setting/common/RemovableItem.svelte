<script lang="ts">
    import {createEventDispatcher} from "svelte";

    const dispatch = createEventDispatcher();
</script>

<div class="removable-item">
    <slot/>

    <button class="button-remove" title="Remove" on:click={() => dispatch("remove")}>
        <img src="img/clickgui/icon-cross.svg" alt="remove">
    </button>
</div>

<style lang="scss">
  .removable-item {
    display: grid;
    grid-template-columns: 1fr max-content;
    column-gap: 5px;
    align-items: center;
    padding-right: 4px;
  }

  .button-remove {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    padding: 0;
    background-color: transparent;
    border: 1px solid transparent;
    border-radius: 0;
    cursor: pointer;
    transition: background-color 100ms ease-out, border-color 100ms ease-out;

    img {
      width: 8px;
      height: 8px;
      opacity: 0.65;
      transition: opacity 100ms ease-out;
    }

    &:hover {
      background-color: var(--sb-bg-raised);
      border-color: var(--sb-border-subtle);

      img {
        opacity: 1;
      }
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 1px;
    }
  }
</style>
