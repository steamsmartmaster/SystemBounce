<script lang="ts">
    export let text: string;
    export let variant: "default" | "error" = "default";
</script>

<div class="tag" class:error={variant === "error"}>
    {text}
</div>

<style lang="scss">

  .tag {
    background-color: var(--sb-bg-inset);
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: calc(14px * var(--sb-font-scale));
    line-height: 1.2;
    padding: 3px 8px;
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    margin-left: 8px;
    transition: background-color 120ms ease-out, border-color 120ms ease-out;
    white-space: nowrap;

    &.error {
      border-color: var(--sb-danger);
      color: var(--sb-danger);
    }
  }
</style>
