<script lang="ts">
    import type {ItemStack} from "../../../../integration/types";
    import {itemTextureUrl} from "../../../../integration/rest";

    export let itemStack: ItemStack;

    $: identifier = itemStack?.identifier ?? "";
    $: maxDamage = Number(itemStack?.maxDamage) || 0;
    $: damage = Number(itemStack?.damage) || 0;
    $: remaining = maxDamage > 0 ? Math.min(1, Math.max(0, (maxDamage - damage) / maxDamage)) : 0;
    $: percent = Math.round(remaining * 100);
    $: showBar = maxDamage > 0;
    $: low = remaining <= 0.2;
</script>

<div class="armor-status" title={identifier}>
    {#if identifier}
        <img class="icon" src={itemTextureUrl(identifier)} alt="" />
    {/if}
    {#if showBar}
        <div class="durability" aria-hidden="true">
            <div class="fill" class:low={low} style="width: {percent}%"></div>
        </div>
    {/if}
</div>

<style lang="scss">
    .armor-status {
        position: relative;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        flex: 0 0 auto;
        box-sizing: border-box;
        width: 24px;
        height: 24px;
        background-color: var(--sb-hud-bg-secondary, var(--sb-bg-secondary));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .icon {
        display: block;
        width: 18px;
        height: 18px;
        image-rendering: pixelated;
    }

    .durability {
        position: absolute;
        left: 3px;
        right: 3px;
        bottom: 1px;
        height: 2px;
        background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 30%, transparent);
    }

    .fill {
        height: 100%;
        background-color: var(--sb-th-accent, var(--sb-accent));
    }

    .fill.low {
        background-color: var(--sb-danger);
    }
</style>
