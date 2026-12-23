<script lang="ts">
    import {onDestroy} from "svelte";
    import {fly} from "svelte/transition";
    import ArmorStatus from "./ArmorStatus.svelte";
    import HealthProgress from "./HealthProgress.svelte";
    import {listen} from "../../../../integration/ws";
    import {REST_BASE} from "../../../../integration/host";
    import type {PlayerData, ItemStack} from "../../../../integration/types";
    import type {TargetChangeEvent} from "../../../../integration/events";
    import {componentStyle, componentStyleAttr} from "../../../../theme/component_style";

    export let settings: Record<string, any> = {};
    export let componentId: string = "";

    let target: PlayerData | null = null;
    let visible = true;
    let avatarFailed = false;
    let hideTimeout: ReturnType<typeof setTimeout> | undefined;

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor", accent: "healthColor"});
    $: accentOverride = componentStyle(settings, {accent: "accentColor"}).vars["--sb-comp-accent"] ?? "";
    $: doubleBorder = Boolean(settings.doubleBorder);
    $: rootStyle = [accentOverride ? `--sb-th-accent: ${accentOverride}` : "", overrideStyle].filter(Boolean).join(";");

    $: armorStacks = getArmorStacks(target);
    $: avatarUrl = target?.uuid ? `${REST_BASE}/api/v1/client/resource/skin?uuid=${encodeURIComponent(target.uuid)}` : "";
    $: initial = getInitial(target?.username);
    $: healthRaw = Math.max(0, numberOrZero(target?.actualHealth));
    $: maxHealthRaw = Math.max(0, numberOrZero(target?.maxHealth));
    $: absorptionRaw = Math.max(0, numberOrZero(target?.absorption));
    $: healthValue = Math.floor(healthRaw);
    $: armorValue = Math.max(0, Math.floor(numberOrZero(target?.armor)));
    $: absorptionDisplay = Math.max(1, Math.floor(absorptionRaw));

    function clearHideTimeout() {
        if (hideTimeout !== undefined) {
            clearTimeout(hideTimeout);
            hideTimeout = undefined;
        }
    }

    function startHideTimeout() {
        clearHideTimeout();
        hideTimeout = setTimeout(() => {
            visible = false;
        }, 1000);
    }

    listen("targetChange", (data: TargetChangeEvent) => {
        target = data.target ?? null;
        visible = true;
        avatarFailed = false;
        startHideTimeout();
    });

    onDestroy(clearHideTimeout);

    startHideTimeout();

    function numberOrZero(value: unknown): number {
        const parsed = Number(value);

        return Number.isFinite(parsed) ? parsed : 0;
    }

    function getInitial(username: string | undefined): string {
        const trimmed = String(username ?? "").trim();

        return trimmed ? trimmed.charAt(0).toUpperCase() : "?";
    }

    /** Helmet, chestplate, leggings, boots — skipping empty slots. */
    function getArmorStacks(data: PlayerData | null): ItemStack[] {
        if (!data || !Array.isArray(data.armorItems)) {
            return [];
        }

        return data.armorItems
            .slice()
            .reverse()
            .filter((item) => {
                if (!item || typeof item.identifier !== "string" || item.identifier === "") {
                    return false;
                }

                if (item.identifier === "minecraft:air" || item.identifier === "air") {
                    return false;
                }

                return item.count === undefined || item.count === null || item.count > 0;
            })
            .slice(0, 4);
    }
</script>

{#if visible && target != null}
    <div
        class="targethud"
        class:double-border={doubleBorder}
        style={rootStyle}
        data-component-id={componentId || undefined}
        transition:fly={{duration: 140, y: 2}}
        role="group"
        aria-label="Target: {target.username}"
    >
        <div class="titlebar">
            <span class="close-box" aria-hidden="true"></span>
            <span class="title">Target</span>
            <span class="stripes" aria-hidden="true"></span>
        </div>

        <div class="main">
            <div class="avatar" aria-hidden="true">
                {#if avatarUrl && !avatarFailed}
                    <img src={avatarUrl} alt="" on:error={() => (avatarFailed = true)} />
                {:else}
                    <span class="initial">{initial}</span>
                {/if}
            </div>

            <div class="identity">
                <div class="name" title={target.username}>{target.username}</div>
                <div class="health-row">
                    <span class="health-value">{healthValue}</span>
                    <span class="health-max">/ {Math.round(maxHealthRaw)}</span>
                    {#if absorptionRaw > 0}
                        <span class="chip chip-absorption" title="Absorption">
                            <span class="chip-label">Abs</span>
                            <span class="chip-value">+{absorptionDisplay}</span>
                        </span>
                    {/if}
                </div>
            </div>

            <div class="side">
                <span class="chip chip-armor" title="Armor points">
                    <span class="chip-label">Armor</span>
                    <span class="chip-value">{armorValue}</span>
                </span>
            </div>

            {#if armorStacks.length > 0}
                <div class="armor-row">
                    {#each armorStacks as stack (stack.identifier)}
                        <ArmorStatus itemStack={stack} />
                    {/each}
                </div>
            {/if}
        </div>

        <HealthProgress maxHealth={maxHealthRaw} health={healthRaw} absorption={absorptionRaw} />
    </div>
{/if}

<style lang="scss">
    .targethud {
        display: inline-flex;
        flex-direction: column;
        width: max-content;
        max-width: 340px;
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

    .targethud.double-border {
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
        background-color: var(--sb-th-accent, var(--sb-accent));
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
        min-width: 16px;
        height: 9px;
        background: repeating-linear-gradient(
            90deg,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 45%, transparent) 0 1px,
            transparent 1px 4px
        );
    }

    .main {
        display: grid;
        grid-template-columns: 40px minmax(0, 1fr) auto;
        column-gap: 8px;
        row-gap: 4px;
        align-items: center;
        padding: 7px 8px 6px;
    }

    .avatar {
        grid-column: 1;
        grid-row: 1;
        align-self: start;
        position: relative;
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        overflow: hidden;
        background-color: var(--sb-hud-bg-secondary, var(--sb-bg-secondary));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        image-rendering: pixelated;
    }

    .avatar img {
        position: absolute;
        display: block;
        width: 800%;
        height: auto;
        left: -100%;
        top: -100%;
        image-rendering: pixelated;
    }

    .initial {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        background-color: color-mix(in srgb, var(--sb-th-accent, var(--sb-accent)) 18%, transparent);
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-display);
        font-size: calc(18px * var(--sb-font-scale));
        line-height: 1;
    }

    .identity {
        grid-column: 2;
        grid-row: 1;
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    .name {
        max-width: 180px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: var(--sb-font-display);
        font-size: calc(14px * var(--sb-font-scale));
        line-height: 1.1;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .health-row {
        display: flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
    }

    .health-value {
        font-family: var(--sb-font-mono);
        font-size: calc(15px * var(--sb-font-scale));
        font-weight: 700;
        line-height: 1;
        font-variant-numeric: tabular-nums;
        color: var(--sb-comp-accent, var(--sb-danger));
    }

    .health-max {
        font-family: var(--sb-font-mono);
        font-size: calc(11px * var(--sb-font-scale));
        line-height: 1;
        font-variant-numeric: tabular-nums;
        color: color-mix(in srgb, var(--sb-comp-text, var(--sb-text)) 62%, transparent);
    }

    .side {
        grid-column: 3;
        grid-row: 1;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 3px;
    }

    .chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 4px;
        white-space: nowrap;
        line-height: 1;
        background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 8%, transparent);
        border: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .chip-label {
        font-family: var(--sb-font-display);
        font-size: calc(11px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .chip-value {
        font-family: var(--sb-font-mono);
        font-size: calc(12px * var(--sb-font-scale));
        font-weight: 700;
        line-height: 1;
        font-variant-numeric: tabular-nums;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .chip-armor .chip-value {
        color: var(--sb-th-accent, var(--sb-accent));
    }

    .chip-absorption {
        border-color: color-mix(in srgb, var(--sb-warning) 55%, var(--sb-comp-border, var(--sb-border)));
        background-color: color-mix(in srgb, var(--sb-warning) 12%, transparent);
    }

    .chip-absorption .chip-label,
    .chip-absorption .chip-value {
        color: var(--sb-warning);
    }

    .armor-row {
        grid-column: 2 / span 2;
        grid-row: 2;
        display: flex;
        align-items: center;
        gap: 4px;
    }
</style>
