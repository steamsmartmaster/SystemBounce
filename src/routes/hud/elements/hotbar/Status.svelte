<script lang="ts">
    export let max: number;
    export let value: number;
    export let color: string;
    export let alignRight: boolean;
    export let label: string | null = null;
    export let icon: string | null = null;

    $: ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
</script>

<div class="progress" class:align-right={alignRight}>
    {#if icon}
        <span
                class="icon"
                style="--sb-status-icon: url('{new URL(`img/hud/hotbar/icon-${icon}.svg`, document.baseURI).href}'); --sb-status-color: {color};"
                aria-hidden="true"
        ></span>
    {/if}
    <div class="track">
        <div class="bar" style="transform: scaleX({ratio}); background-color: {color};"></div>
    </div>
    {#if label}
        <div class="label">{label}</div>
    {/if}
</div>

<style lang="scss">

  .progress {
    display: flex;
    align-items: center;
    gap: 5px;
    height: 18px;

    &.align-right {
      flex-direction: row-reverse;

      .bar {
        transform-origin: right center;
      }
    }
  }

  .track {
    position: relative;
    flex: 1 1 auto;
    height: 16px;
    overflow: hidden;
    background-color: color-mix(in srgb, var(--sb-hotbar-track-bg, var(--sb-comp-bg, var(--sb-hud-bg-inset))) var(--sb-hotbar-opacity, 90%), transparent);
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    box-shadow: 0 0 0 1px var(--sb-hotbar-border, var(--sb-comp-border, var(--sb-border)));
  }

  .bar {
    height: 100%;
    width: 100%;
    transform-origin: left center;
    transition: transform 160ms ease-out;
    will-change: transform;
  }

  .icon {
    flex: 0 0 auto;
    width: 12px;
    height: 12px;
    background-color: var(--sb-status-color, var(--sb-comp-text, var(--sb-text)));
    -webkit-mask: var(--sb-status-icon) center / contain no-repeat;
    mask: var(--sb-status-icon) center / contain no-repeat;
  }

  .label {
    flex: 0 0 auto;
    color: var(--sb-comp-text, var(--sb-text));
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    line-height: 1;
    white-space: nowrap;
  }
</style>
