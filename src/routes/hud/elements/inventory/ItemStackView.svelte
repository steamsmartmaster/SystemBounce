<script lang="ts">
    import type {ItemStack} from "../../../../integration/types";
    import {itemTextureUrl} from "../../../../integration/rest";

    export let stack: ItemStack;

    const {count, damage, identifier, maxDamage, enchantments} = stack;

    const countColor = count <= 0 ? "var(--sb-comp-text, var(--sb-text-muted))" : "var(--sb-comp-text, var(--sb-text))";

    const healthRatio = maxDamage > 0 ? Math.max(0, Math.min(1, (maxDamage - damage) / maxDamage)) : 1;
    const durabilityColor = healthRatio >= 0.5
        ? `color-mix(in srgb, var(--sb-warning) ${Math.round((1 - healthRatio) * 200)}%, var(--sb-success))`
        : `color-mix(in srgb, var(--sb-danger) ${Math.round((0.5 - healthRatio) * 200)}%, var(--sb-warning))`;
</script>

<div class="item-stack">
    {#if enchantments}
        <div class="mask" style="mask-image: url({itemTextureUrl(identifier)})"></div>
    {/if}
    <img class="item-icon" src={itemTextureUrl(identifier)} alt={identifier}/>

    <div class="durability-bar" class:hidden={damage === 0}>
        <div class="durability"
             style="transform: scaleX({healthRatio}); background-color: {durabilityColor};">
        </div>
    </div>

    <div class="count" class:hidden={count === 1 || identifier === "minecraft:air"} style="color: {countColor}">
        {count}
    </div>
</div>

<style lang="scss">

  .hidden {
    display: none;
  }

  .item-stack {
    position: relative;
    width: 32px;
    height: 32px;
    flex: 0 0 auto;
  }

  .mask {
    position: absolute;
    background: radial-gradient(circle, var(--item-enchant-glow-start-color), var(--item-enchant-glow-end-color) 100%);
    mix-blend-mode: screen;
    scale: 105%;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    mask-size: cover;
  }

  .item-icon {
    width: 100%;
    height: 100%;
  }

  .durability-bar {
    position: absolute;
    bottom: 0;
    left: 10%;
    width: 80%;
    height: 2px;
    background-color: var(--item-damage-background-color);
  }

  .durability {
    height: 100%;
    width: 100%;
    transform-origin: left center;
    transition: transform 150ms ease-out;
  }

  .count {
    position: absolute;
    bottom: 0;
    right: 0;
    font-size: 14px;
    line-height: 1;
    font-weight: bold;
    text-shadow: 1px 1px 0 var(--sb-bg-primary);
    font-family: var(--sb-font-mono);
  }
</style>
