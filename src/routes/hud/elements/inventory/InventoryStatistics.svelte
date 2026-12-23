<!--
  - This file is part of LiquidBounce (https://github.com/CCBlueX/LiquidBounce)
  -
  - Copyright (c) 2015 - 2026 CCBlueX
  -
  - LiquidBounce is free software: you can redistribute it and/or modify
  - it under the terms of the GNU General Public License as published by
  - the Free Software Foundation, either version 3 of the License, or
  - (at your option) any later version.
  -
  - LiquidBounce is distributed in the hope that it will be useful,
  - but WITHOUT ANY WARRANTY; without even the implied warranty of
  - MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
  - GNU General Public License for more details.
  -
  - You should have received a copy of the GNU General Public License
  - along with LiquidBounce. If not, see <https://www.gnu.org/licenses/>.
  -->

<script lang="ts">
    import GenericPlayerInventory from "./GenericPlayerInventory.svelte";
    import type {PlayerInventory} from "../../../../integration/events";
    import type {ItemStack} from "../../../../integration/types";
    import type {HudInventoryStatisticsSettings} from "../../components";
    import {componentStyleAttr} from "../../../../theme/component_style";

    export let settings: { [name: string]: any } = {};

    let cSettings: HudInventoryStatisticsSettings;
    let getInventoryStatisticsStacks: (inventory: PlayerInventory) => ItemStack[];

    function calculateInventoryStatisticsStacks(
        inventory: PlayerInventory,
        settings: HudInventoryStatisticsSettings
    ): ItemStack[] {
        const selectedItems = settings.items;
        if (!Array.isArray(selectedItems) || selectedItems.length === 0) {
            return [];
        }

        const counts = new Map<string, number>();

        for (const identifier of selectedItems) {
            counts.set(identifier, 0);
        }

        for (const stack of inventory.main) {
            if (stack.count <= 0) {
                continue;
            }

            const identifier = stack.identifier.toLowerCase();
            const currentCount = counts.get(identifier);

            if (currentCount !== undefined) {
                counts.set(identifier, currentCount + stack.count);
            }
        }

        const mergedStacks = selectedItems
            .map((identifier) => ({
                identifier,
                count: counts.get(identifier) ?? 0,
                damage: 0,
                maxDamage: 0,
                displayName: identifier,
            }));

        return settings.showEmpty ? mergedStacks : mergedStacks.filter(it => it.count);
    }

    $: cSettings = settings as HudInventoryStatisticsSettings;
    $: getInventoryStatisticsStacks = (inventory) => calculateInventoryStatisticsStacks(inventory, cSettings);
    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});
    $: doubleBorder = settings?.doubleBorder === true;
</script>

<div class="inventory-statistics" class:double-border={doubleBorder} style={overrideStyle}>
    <div class="titlebar">
        <span class="close-box" aria-hidden="true"></span>
        <span class="title">Inventory Statistics</span>
        <span class="stripes" aria-hidden="true"></span>
    </div>
    <div class="body">
        <GenericPlayerInventory
                rowLength={cSettings.rowLength}
                backgroundColor="transparent"
                gap="2px"
                settings={settings}
                getRenderedStacks={it => getInventoryStatisticsStacks(it)}
        />
    </div>
</div>

<style lang="scss">
  .inventory-statistics {
    display: inline-flex;
    flex-direction: column;
    width: max-content;
    overflow: hidden;
    background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    border: 1px solid var(--sb-comp-border, var(--sb-border));
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
    color: var(--sb-comp-text, var(--sb-text));
  }

  .inventory-statistics.double-border {
    padding: 4px;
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

  .body {
    display: flex;
    justify-content: center;
    padding: 6px;
  }
</style>
