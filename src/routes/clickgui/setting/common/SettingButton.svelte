<script lang="ts">
    export let value: string;
</script>

<button class="setting-button" on:click>{value}</button>

<style lang="scss">
  .setting-button {
    font-family: var(--sb-font-display);
    font-weight: 400;
    font-size: calc(10px * var(--sb-font-scale));
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--sb-text);
    background-color: var(--sb-bg-secondary);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    padding: 6px 10px;
    width: 100%;
    cursor: pointer;

    &:hover {
      background-color: var(--sb-bg-raised);
      border-color: var(--sb-accent);
      color: var(--sb-accent);
    }

    &:active {
      transform: translate(1px, 1px);
    }
  }
</style>
