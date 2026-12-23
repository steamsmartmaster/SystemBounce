<script lang="ts">
    import {onMount} from "svelte";
    import {fly} from "svelte/transition";
    import {listen} from "../../../integration/ws";
    import {getPlayerInventory, itemTextureUrl} from "../../../integration/rest";
    import type {ClientPlayerDataEvent, ClientPlayerInventoryEvent} from "../../../integration/events";
    import type {ItemStack} from "../../../integration/types";
    import {componentStyle, componentStyleAttr} from "../../../theme/component_style";

    export let settings: Record<string, any> = {};
    export let componentId: string = "";
    export let rowLength: number | undefined = undefined;

    const ARMOR_SLOTS = 4;

    interface ArmorSlot {
        stack: ItemStack | null;
        key: string;
        percent: number;
        low: boolean;
        showBar: boolean;
    }

    let inventoryArmor: ItemStack[] | null = null;
    let dataArmor: ItemStack[] | null = null;
    let armorPoints: number | null = null;

    listen("clientPlayerInventory", (data: ClientPlayerInventoryEvent) => {
        inventoryArmor = data.inventory?.armor ?? [];
    });

    listen("clientPlayerData", (data: ClientPlayerDataEvent) => {
        const playerData = data.playerData;

        if (!playerData) {
            return;
        }

        dataArmor = Array.isArray(playerData.armorItems) ? playerData.armorItems : null;
        armorPoints = typeof playerData.armor === "number" ? playerData.armor : null;
    });

    onMount(async () => {
        try {
            const inventory = await getPlayerInventory();
            inventoryArmor = inventory?.armor ?? [];
        } catch {
            // Fall back to live inventory / player data events.
        }
    });

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor", accent: "durabilityColor"});
    $: accentOverride = componentStyle(settings, {accent: "accentColor"}).vars["--sb-comp-accent"] ?? "";
    $: durabilityOverride = Boolean(componentStyle(settings, {accent: "durabilityColor"}).vars["--sb-comp-accent"]);
    $: slotBgOverride = componentStyle(settings, {bg: "slotBackground"}).vars["--sb-comp-bg"] ?? "";
    $: doubleBorder = Boolean(settings.doubleBorder);
    $: layout = String(settings.layout ?? "Vertical").toLowerCase() === "horizontal" ? "horizontal" : "vertical";
    $: columns = resolveColumns(rowLength ?? settings.rowLength ?? (layout === "horizontal" ? 4 : 1));

    $: inventorySlots = normalizeArmor(inventoryArmor);
    $: dataSlots = normalizeArmor(dataArmor);
    $: armorSlots = inventorySlots.length > 0 ? inventorySlots : dataSlots;
    $: slots = Array.from({length: ARMOR_SLOTS}, (_, index) => toSlot(armorSlots[index] ?? null, index));
    $: rootStyle = [
        accentOverride ? `--sb-armor-accent: ${accentOverride}` : "",
        slotBgOverride ? `--sb-comp-slot-bg: ${slotBgOverride}` : "",
        overrideStyle,
        `--sb-armor-columns: ${columns}`,
    ]
        .filter(Boolean)
        .join(";");

    function resolveColumns(value: unknown): number {
        const parsed = Number(value);

        if (!Number.isFinite(parsed)) {
            return 1;
        }

        return Math.max(1, Math.min(8, Math.floor(parsed)));
    }

    function normalizeArmor(items: ItemStack[] | null | undefined): (ItemStack | null)[] {
        if (!Array.isArray(items)) {
            return [];
        }

        return items
            .slice()
            .reverse()
            .map((item) => {
                if (!item || typeof item.identifier !== "string" || item.identifier === "") {
                    return null;
                }

                if (item.identifier === "minecraft:air" || item.identifier === "air") {
                    return null;
                }

                if (item.count !== undefined && item.count !== null && item.count <= 0) {
                    return null;
                }

                return item;
            });
    }

    function toSlot(stack: ItemStack | null, index: number): ArmorSlot {
        const maxDamage = Number(stack?.maxDamage) || 0;
        const damage = Number(stack?.damage) || 0;
        const remaining = maxDamage > 0 ? Math.min(1, Math.max(0, (maxDamage - damage) / maxDamage)) : 0;

        return {
            stack,
            key: `${index}:${stack?.identifier ?? "empty"}`,
            percent: Math.round(remaining * 100),
            low: remaining <= 0.2 && !durabilityOverride,
            showBar: maxDamage > 0,
        };
    }
</script>

<div
    class="armor"
    class:double-border={doubleBorder}
    style={rootStyle}
    transition:fly={{duration: 140, y: 2}}
    data-component-id={componentId || undefined}
    role="group"
    aria-label="Armor"
>
    <div class="titlebar">
        <span class="close-box" aria-hidden="true"></span>
        <span class="title">Armor</span>
        <span class="stripes" aria-hidden="true"></span>
        {#if armorPoints !== null}
            <span class="points">{armorPoints}</span>
        {/if}
    </div>
    <div class="body">
        {#each slots as slot (slot.key)}
            <div
                class="slot"
                class:empty={!slot.stack}
                title={slot.stack ? slot.stack.identifier : undefined}
            >
                {#if slot.stack}
                    <img class="item-icon" src={itemTextureUrl(slot.stack.identifier)} alt="" />
                {/if}
                {#if slot.showBar}
                    <div class="durability-track" aria-hidden="true">
                        <div class="durability-fill" class:low={slot.low} style="width: {slot.percent}%"></div>
                    </div>
                {/if}
            </div>
        {/each}
    </div>
</div>

<style lang="scss">
    .armor {
        display: inline-flex;
        flex-direction: column;
        width: max-content;
        white-space: nowrap;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        color: var(--sb-comp-text, var(--sb-text));
        box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
        overflow: hidden;
        user-select: none;
    }

    .armor.double-border {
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
        background-color: var(--sb-armor-accent, var(--sb-accent));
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
        min-width: 14px;
        height: 9px;
        background: repeating-linear-gradient(
            90deg,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 45%, transparent) 0 1px,
            transparent 1px 4px
        );
    }

    .points {
        flex: 0 0 auto;
        font-family: var(--sb-font-mono);
        font-size: calc(11px * var(--sb-font-scale));
        font-weight: 700;
        line-height: 1;
        font-variant-numeric: tabular-nums;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .body {
        display: grid;
        grid-template-columns: repeat(var(--sb-armor-columns, 1), 32px);
        justify-content: center;
        gap: 3px;
        padding: 6px;
    }

    .slot {
        position: relative;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        box-sizing: border-box;
        width: 32px;
        height: 32px;
        padding-top: 2px;
        background-color: var(--sb-comp-slot-bg, var(--sb-hud-bg-secondary, var(--sb-bg-secondary)));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .slot.empty {
        background-color: color-mix(in srgb, var(--sb-comp-slot-bg, var(--sb-hud-bg-secondary, var(--sb-bg-secondary))) 50%, transparent);
        border-style: dashed;
        border-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 55%, transparent);
        box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--sb-comp-bg, var(--sb-hud-bg)) 60%, transparent);
    }

    .item-icon {
        display: block;
        width: 24px;
        height: 24px;
        image-rendering: pixelated;
    }

    .durability-track {
        position: absolute;
        left: 4px;
        right: 4px;
        bottom: 2px;
        height: 2px;
        background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 30%, transparent);
    }

    .durability-fill {
        height: 100%;
        background-color: var(--sb-comp-accent, var(--sb-success));
    }

    .durability-fill.low {
        background-color: var(--sb-danger);
    }
</style>
