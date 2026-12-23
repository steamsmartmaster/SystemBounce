<script>
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="draggable-item" on:dragstart|preventDefault>
    <img src="img/clickgui/icon-drag.svg" alt="drag" draggable="false">

    <slot />
</div>

<style lang="scss">
  .draggable-item {
    display: grid;
    grid-template-columns: max-content 1fr;
    column-gap: 10px;
    align-items: start;
    cursor: grab;

    &:active {
      cursor: grabbing;
    }

    > img {
      margin-top: 7px;
      opacity: 0.65;
      transition: opacity 100ms ease-out;
    }

    &:hover > img {
      opacity: 1;
    }

    :global(img) {
      -webkit-user-drag: none;
      user-select: none;
    }
  }
</style>
