<script lang="ts">
    import type {ItemStack} from "../../../../integration/types";
    import {listen} from "../../../../integration/ws";
    import type {ClientPlayerInventoryEvent, PlayerInventory} from "../../../../integration/events";
    import ItemStackView from "./ItemStackView.svelte";
    import {onMount} from "svelte";
    import {getPlayerInventory} from "../../../../integration/rest";
    import {componentStyleAttr} from "../../../../theme/component_style";
    import {intToHex} from "../../../../integration/util";

    export let rowLength: number;
    export let backgroundColor: string = "var(--inventory-background-color)";
    export let gap: string = "2px";
    export let title: string = "";
    export let getRenderedStacks: (inventory: PlayerInventory) => ItemStack[];
    export let settings: Record<string, any> = {};

    let inventory: PlayerInventory | undefined;
    let stacks: ItemStack[] = [];

    listen("clientPlayerInventory", (data: ClientPlayerInventoryEvent) => {
        inventory = data.inventory;
    });

    onMount(async () => {
        inventory = await getPlayerInventory();
    });

    function colorOverride(value: unknown): string | null {
        if (typeof value === "number" && Number.isFinite(value)) {
            const argb = value >>> 0;
            if ((argb >>> 24) === 0) return null;
            return intToHex(argb);
        }
        if (typeof value === "string") {
            const hex = value.trim();
            if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) {
                const alphaHex = hex.length === 4
                    ? hex.slice(3, 4).repeat(2)
                    : hex.length === 9
                        ? hex.slice(7, 9)
                        : "ff";
                return parseInt(alphaHex, 16) === 0 ? null : hex;
            }
        }
        return null;
    }

    $: isPanel = backgroundColor !== "transparent";
    $: doubleBorder = settings?.doubleBorder === true;
    $: columns = Number.isFinite(Number(rowLength)) ? Math.max(1, Math.floor(Number(rowLength))) : 1;
    $: slotBackground = colorOverride(settings?.slotBackground);
    $: slotDivider = colorOverride(settings?.slotDivider);
    $: rootStyle = [
        componentStyleAttr(settings, {text: "textColor"}),
        `--sb-inv-bg: ${backgroundColor}`,
        slotBackground ? `--sb-inv-slot-bg: ${slotBackground}` : "",
        slotDivider ? `--sb-inv-slot-divider: ${slotDivider}` : "",
        `--row-length: ${columns}`,
        `--sb-inv-gap: ${gap}`,
    ].filter(Boolean).join("; ");

    $: stacks = inventory ? getRenderedStacks(inventory) : [];
</script>

<div class="inventory" class:panel={isPanel} class:double-border={isPanel && doubleBorder} style={rootStyle}>
    {#if isPanel && title}
        <div class="titlebar">
            <span class="close-box" aria-hidden="true"></span>
            <span class="title">{title}</span>
            <span class="stripes" aria-hidden="true"></span>
        </div>
    {/if}
    <div class="slots">
        {#each stacks as stack (stack)}
            <div class="slot">
                <ItemStackView {stack}/>
            </div>
        {/each}
    </div>
</div>

<style lang="scss">
  .inventory {
    display: inline-flex;
    flex-direction: column;
    width: max-content;

    &.panel {
      overflow: hidden;
      background-color: var(--sb-comp-bg, var(--sb-inv-bg, var(--sb-hud-bg)));
      border: 1px solid var(--sb-comp-border, var(--sb-border));
      border-radius: var(--sb-comp-radius, var(--sb-radius));
      box-shadow:
              var(--sb-comp-inner, 0 0 0 transparent),
              2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
    }

    &.panel.double-border {
      padding: 4px;
    }
  }

  .titlebar {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 3px 6px;
    background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 10%, var(--sb-comp-bg, var(--sb-hud-bg)));
    border-bottom: 1px solid var(--sb-comp-border, var(--sb-border));
  }

  .close-box {
    position: relative;
    flex: 0 0 auto;
    width: 9px;
    height: 9px;
    background-color: var(--sb-comp-accent, var(--sb-accent));
    border: 1px solid var(--sb-comp-border, var(--sb-border));
  }

  .close-box::after {
    content: "";
    position: absolute;
    inset: 2px;
    background-color: var(--sb-comp-bg, var(--sb-hud-bg));
  }

  .title {
    flex: 0 0 auto;
    font-family: var(--sb-font-display);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 400;
    line-height: 1;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--sb-comp-text, var(--sb-text));
  }

  .stripes {
    flex: 1 1 auto;
    min-width: 18px;
    height: 9px;
    background: repeating-linear-gradient(
            90deg,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 45%, transparent) 0 1px,
            transparent 1px 4px
    );
  }

  .slots {
    display: grid;
    grid-template-columns: repeat(var(--row-length, 9), 36px);
    grid-auto-rows: 36px;
    gap: var(--sb-inv-gap, 2px);
    justify-content: center;
    align-items: center;
    justify-items: center;
  }

  .inventory.panel .slots {
    padding: 6px;
  }

  .slot {
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    background-color: var(--sb-inv-slot-bg, var(--sb-hud-bg-secondary));
    border: 1px solid var(--sb-inv-slot-divider, var(--sb-border-subtle));
    border-radius: var(--sb-comp-radius, var(--sb-radius));
  }
</style>
