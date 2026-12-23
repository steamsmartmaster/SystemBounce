<script lang="ts">
    import {fly} from "svelte/transition";
</script>

<div class="option-bar" in:fly|global={{duration: 180, x: 40}}>
    <slot />
</div>

<style lang="scss">

    .option-bar {
      background-color: var(--sb-bg-secondary);
      border: 1px solid var(--sb-border);
      box-shadow: 2px 2px 0 var(--sb-shadow);
      padding: 13px 16px;
      display: flex;
      border-radius: 0;
      align-items: center;
      column-gap: 16px;
      margin-bottom: 16px;
      min-height: 60px;
    }
</style>
