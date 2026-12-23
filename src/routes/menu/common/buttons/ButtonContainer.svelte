<script lang="ts">
    export let vertical = false;
</script>

<div class="button-container" class:vertical>
    <slot />
</div>

<style lang="scss">

    .button-container {
      background-color: var(--sb-bg-secondary);
      border: 1px solid var(--sb-border);
      box-shadow: 2px 2px 0 var(--sb-shadow);
      padding: 7px;
      width: max-content;
      border-radius: 0;
      display: flex;
      column-gap: 7px;

      &.vertical {
        flex-direction: column;
        row-gap: 7px;
        padding: 7px;
      }
    }
</style>
