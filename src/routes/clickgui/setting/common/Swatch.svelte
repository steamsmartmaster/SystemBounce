<script lang="ts">
    export let name: string;
    export let icon: string | undefined = undefined;
    export let selected = false;
    export let dimmed = false;
    export let grayscale = false;
</script>

<button class="swatch" class:selected class:dimmed class:grayscale title={name} on:click on:mouseenter on:mouseleave>
    {#if icon}
        <img src={icon} alt={name} draggable="false">
    {/if}
</button>

<style lang="scss">
  .swatch {
    width: 20px;
    height: 20px;
    padding: 2px;
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    background-color: var(--sb-bg-inset);
    cursor: pointer;
    box-sizing: border-box;

    &:hover {
      border-color: var(--sb-accent);
      background-color: var(--sb-bg-raised);
    }

    &.selected {
      border-color: var(--sb-accent);
      outline: 1px solid var(--sb-accent);
      outline-offset: 1px;
      background-color: var(--sb-accent-soft);
    }

    &.dimmed img {
      opacity: 0.35;
    }

    &.grayscale img {
      filter: grayscale(1);
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
    }
  }
</style>
