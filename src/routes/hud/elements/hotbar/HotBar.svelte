<script lang="ts">
    import Status from "./Status.svelte";
    import {listen} from "../../../../integration/ws";
    import type {PlayerData, TextComponent as TTExtComponent} from "../../../../integration/types";
    import {onMount} from "svelte";
    import {getPlayerData} from "../../../../integration/rest";
    import {fade} from "svelte/transition";
    import TextComponent from "../../../menu/common/TextComponent.svelte";
    import type {ClientPlayerDataEvent, OverlayMessageEvent} from "../../../../integration/events";
    import {componentStyleAttr} from "../../../../theme/component_style";
    import {intToHex} from "../../../../integration/util";

    export let settings: Record<string, any> = {};

    let lastSlot = 0;
    let currentSlot = 0;
    let playerData: PlayerData | null = null;
    let maxAbsorption = 0;
    let slotsElement: HTMLElement | undefined;

    let showItemStackName = false;
    let showItemStackNameTimeout: number | null = null;
    let itemStackName: TTExtComponent | string | null = null;
    let overlayMessage: OverlayMessageEvent | null = null;
    let overlayMessageTimeout: number | null = null;

    const NEUTRAL_TEXT = "var(--sb-comp-text, var(--sb-text))";

    // Legacy Minecraft colour names are mapped onto SystemBounce tokens so that
    // item names and overlay messages stay readable in every theme.
    const MC_COLOR_TOKENS: { [name: string]: string } = {
        black: NEUTRAL_TEXT,
        dark_blue: "var(--sb-accent)",
        dark_green: "var(--sb-success)",
        dark_aqua: "var(--sb-accent)",
        dark_red: "var(--sb-danger)",
        dark_purple: "var(--sb-accent)",
        gold: "var(--sb-warning)",
        gray: "var(--sb-text-muted)",
        dark_gray: "var(--sb-text-muted)",
        blue: "var(--sb-accent)",
        green: "var(--sb-success)",
        aqua: "var(--sb-accent)",
        red: "var(--sb-danger)",
        light_purple: "var(--sb-accent)",
        yellow: "var(--sb-warning)",
        white: NEUTRAL_TEXT,
    };

    const MC_LEGACY_NAMES = [
        "black", "dark_blue", "dark_green", "dark_aqua", "dark_red", "dark_purple",
        "gold", "gray", "dark_gray", "blue", "green", "aqua", "red", "light_purple",
        "yellow", "white",
    ];

    // Literal Minecraft palette hexes are also folded onto tokens, so scoreboard-style
    // colours stay readable in paper and charcoal themes.
    const MC_HEX_TOKENS: { [hex: string]: string } = {
        "#000": NEUTRAL_TEXT,
        "#000000": NEUTRAL_TEXT,
        "#fff": NEUTRAL_TEXT,
        "#ffffff": NEUTRAL_TEXT,
        "#aaa": "var(--sb-text-muted)",
        "#aaaaaa": "var(--sb-text-muted)",
        "#555": "var(--sb-text-muted)",
        "#555555": "var(--sb-text-muted)",
        "#0000aa": "var(--sb-accent)",
        "#5555ff": "var(--sb-accent)",
        "#00aaaa": "var(--sb-accent)",
        "#55ffff": "var(--sb-accent)",
        "#aa00aa": "var(--sb-accent)",
        "#ff55ff": "var(--sb-accent)",
        "#00aa00": "var(--sb-success)",
        "#55ff55": "var(--sb-success)",
        "#aa0000": "var(--sb-danger)",
        "#ff5555": "var(--sb-danger)",
        "#ffaa00": "var(--sb-warning)",
        "#ffff55": "var(--sb-warning)",
    };

    function themeColor(color: string | null | undefined): string {
        if (color == null) return NEUTRAL_TEXT;
        const key = color.trim().toLowerCase();
        return MC_HEX_TOKENS[key] ?? MC_COLOR_TOKENS[key] ?? color;
    }

    function themeLegacyString(text: string, fallbackColor: string): TTExtComponent {
        const parts = (text.startsWith("§") ? text : `§f${text}`).split("§");
        let color = fallbackColor;
        let bold = false;
        let italic = false;
        let underlined = false;
        let strikethrough = false;
        let obfuscated = false;
        const extra: TTExtComponent[] = [];

        for (const part of parts) {
            if (!part) continue;
            const code = part.charAt(0).toLowerCase();
            const chunk = part.slice(1);
            const index = parseInt(code, 16);

            if (!Number.isNaN(index)) {
                color = MC_COLOR_TOKENS[MC_LEGACY_NAMES[index]] ?? fallbackColor;
            } else if (code === "k") {
                obfuscated = true;
            } else if (code === "l") {
                bold = true;
            } else if (code === "m") {
                strikethrough = true;
            } else if (code === "n") {
                underlined = true;
            } else if (code === "o") {
                italic = true;
            } else if (code === "r") {
                color = fallbackColor;
                bold = italic = underlined = strikethrough = obfuscated = false;
            } else {
                extra.push({color, bold, italic, underlined, strikethrough, obfuscated, text: `§${part}`});
                continue;
            }

            extra.push({color, bold, italic, underlined, strikethrough, obfuscated, text: chunk});
        }

        return {color: fallbackColor, text: "", extra};
    }

    function themeText(text: TTExtComponent | string | null | undefined): TTExtComponent | null {
        if (text == null) return null;
        if (typeof text === "string") {
            return themeLegacyString(text, NEUTRAL_TEXT);
        }

        const themed: TTExtComponent = {...text, color: themeColor(text.color)};
        if (text.extra) {
            themed.extra = text.extra.map((e) => typeof e === "string"
                ? themeLegacyString(e, themed.color)
                : (themeText(e) ?? {color: themed.color, text: ""}));
        }
        return themed;
    }

    function colorOverride(value: unknown): string | null {
        if (typeof value === "number" && Number.isFinite(value)) {
            const argb = value >>> 0;
            if (((argb >>> 24) & 0xff) === 0) return null;
            return intToHex(argb);
        }
        if (typeof value === "string") {
            const trimmed = value.trim();
            if (!/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) return null;
            if (trimmed.length === 5) {
                // #rgba — an alpha nibble of 0 means "follow theme".
                return trimmed.slice(4, 5).toLowerCase() === "0" ? null : trimmed;
            }
            if (trimmed.length === 9 && trimmed.slice(7, 9).toLowerCase() === "00") return null;
            return trimmed;
        }
        return null;
    }

    function clampOpacity(value: unknown): number {
        const n = Number(value);
        if (!Number.isFinite(n)) return 90;
        return Math.max(0, Math.min(100, Math.round(n)));
    }

    $: opacity = clampOpacity(settings?.backgroundOpacity ?? 90);
    $: selectedOverride = colorOverride(settings?.selectedBackground);
    $: baseStyle = componentStyleAttr(settings, {accent: "selectedBorder"});
    $: hotbarStyle = [
        baseStyle,
        `--sb-hotbar-opacity: ${opacity}%`,
        selectedOverride ? `--sb-hotbar-selected: ${selectedOverride}` : "",
    ].filter(Boolean).join("; ");

    $: themedOverlayText = overlayMessage !== null ? themeText(overlayMessage.text) : null;
    $: themedItemStackName = showItemStackName && itemStackName !== null ? themeText(itemStackName) : null;

    function updatePlayerData(s: PlayerData) {
        playerData = s;
        if (playerData.absorption <= 0) {
            maxAbsorption = 0;
        }
        if (playerData.absorption > maxAbsorption) {
            maxAbsorption = playerData.absorption;
        }
        currentSlot = playerData.selectedSlot;
        if (currentSlot !== lastSlot) {
            lastSlot = currentSlot;
            if (playerData.mainHandStack.identifier !== "minecraft:air") {
                itemStackName = playerData.mainHandStack.displayName;
                if (showItemStackNameTimeout !== null) {
                    clearTimeout(showItemStackNameTimeout);
                }
                showItemStackName = true;
                showItemStackNameTimeout = setTimeout(() => {
                    showItemStackName = false;
                }, 2000);
            }
        }
    }

    listen("clientPlayerData", (event: ClientPlayerDataEvent) => {
        updatePlayerData(event.playerData);
    });

    listen("overlayMessage", (event: OverlayMessageEvent) => {
        overlayMessage = event;
        if (overlayMessageTimeout !== null) {
            clearTimeout(overlayMessageTimeout);
        }
        overlayMessageTimeout = setTimeout(() => {
            overlayMessage = null;
        }, 3000)
    });

    onMount(async () => {
        updatePlayerData(await getPlayerData());
    });
</script>

{#if playerData && playerData.gameMode !== "spectator"}
    <div class="hotbar" style={hotbarStyle}>
        {#if overlayMessage !== null && themedOverlayText !== null}
            <div class="overlay-message" out:fade={{duration: 150}}
                 style="max-width: {slotsElement?.offsetWidth ?? 0}px">
                <TextComponent fontSize={14} textComponent={themedOverlayText} allowPreformatting={true}
                               inheritedColor={NEUTRAL_TEXT}/>
            </div>
        {/if}
        {#if themedItemStackName !== null}
            <div class="item-name" out:fade={{duration: 150}}>
                <TextComponent fontSize={14} textComponent={themedItemStackName} inheritedColor={NEUTRAL_TEXT}/>
            </div>
        {/if}
        <div class="status">

            <div class="pair">
                {#if playerData.armor > 0}
                    <Status
                            max={20}
                            value={playerData.armor}
                            color="var(--hotbar-armor-color)"
                            alignRight={false}
                            icon="shield"
                    />
                {:else}
                    <div></div>
                {/if}

                {#if playerData.air < playerData.maxAir}
                    <Status
                            max={playerData.maxAir}
                            value={playerData.air}
                            color="var(--hotbar-air-color)"
                            alignRight={true}
                    />
                {:else}
                    <div></div>
                {/if}
            </div>

            {#if playerData.gameMode !== "creative"}
                {#if playerData.absorption > 0}
                    <div class="pair">
                        <Status
                                max={maxAbsorption}
                                value={playerData.absorption}
                                color="var(--hotbar-absorption-color)"
                                alignRight={false}
                        />

                        <div></div>
                    </div>
                {/if}
                <div class="pair">
                    <Status
                            max={playerData.maxHealth}
                            value={playerData.health}
                            color="var(--hotbar-health-color)"
                            alignRight={false}
                            icon="heart"
                    />
                    <Status
                            max={20}
                            value={playerData.food}
                            color="var(--hotbar-hunger-color)"
                            alignRight={true}
                            icon="food"
                    />
                </div>
            {/if}
            {#if playerData.experienceLevel > 0}
                <Status
                        max={100} value={playerData.experienceProgress * 100}
                        color="var(--hotbar-experience-color)"
                        alignRight={false}
                        label={playerData.experienceLevel.toString()}
                />
            {/if}

        </div>

        <div class="hotbar-elements">
            <div class="slider" style="left: {currentSlot * 45}px"></div>
            <div class="slots" bind:this={slotsElement}>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
            </div>
        </div>

        {#if playerData?.offHandStack.identifier !== "minecraft:air"}
            <div class="offhand-slot"></div>
        {/if}
    </div>
{/if}

<style lang="scss">

  .hotbar {
    --sb-hotbar-strip-bg: var(--sb-comp-bg, var(--sb-hud-bg-secondary));
    --sb-hotbar-panel-bg: var(--sb-comp-bg, var(--sb-hud-bg));
    --sb-hotbar-track-bg: var(--sb-comp-bg, var(--sb-hud-bg-inset));
    --sb-hotbar-border: var(--sb-comp-border, var(--sb-border));
    --sb-hotbar-divider: var(--sb-comp-border, var(--sb-border-subtle));
    --sb-hotbar-selected-bg: var(--sb-hotbar-selected, var(--sb-accent-soft));

    position: relative;
    display: flex;
    flex-direction: column;
    width: 405px;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 25px;
  }

  .status {
    display: flex;
    flex-direction: column;
    margin-bottom: 5px;
    row-gap: 5px;
    column-gap: 20px;
  }

  .hotbar-elements {
    position: relative;
    flex: 0 0 auto;
    width: 405px;
    height: 45px;
    overflow: hidden;
    background-color: color-mix(in srgb, var(--sb-hotbar-strip-bg) var(--sb-hotbar-opacity), transparent);
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    // 1px frame painted outside the box so the 405x45 slot geometry (and the
    // Minecraft-rendered item icons) stay aligned with the DOM.
    box-shadow: 0 0 0 1px var(--sb-hotbar-border);

    &::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
      border-radius: inherit;
      box-shadow: var(--sb-comp-inner, 0 0 0 0 transparent);
    }

    .slider {
      position: absolute;
      top: 0;
      width: 45px;
      height: 45px;
      z-index: 3;
      box-sizing: border-box;
      border: 2px solid var(--sb-comp-accent, var(--sb-accent));
      border-radius: var(--sb-comp-radius, var(--sb-radius));
      background-color: color-mix(in srgb, var(--sb-hotbar-selected-bg) var(--sb-hotbar-opacity), transparent);
      /* transition: linear left 0.05s; TODO: Animation is possible but annoying */
    }

    .slots {
      display: flex;
    }

    .slot {
      width: 45px;
      height: 45px;
    }

    .slot + .slot {
      box-shadow: inset 1px 0 0 var(--sb-hotbar-divider);
    }
  }

  .offhand-slot {
    position: absolute;
    bottom: 0;
    left: -65px;
    width: 45px;
    height: 45px;
    background-color: color-mix(in srgb, var(--sb-hotbar-strip-bg) var(--sb-hotbar-opacity), transparent);
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    box-shadow: var(--sb-comp-inner, 0 0 0 0 transparent), 0 0 0 1px var(--sb-hotbar-border);
  }

  .item-name {
    width: max-content;
    max-width: 405px;
    box-sizing: border-box;
    margin: 0 auto 8px;
    padding: 4px 8px;
    color: var(--sb-comp-text, var(--sb-text));
    font-size: 14px;
    font-weight: 500;
    background-color: color-mix(in srgb, var(--sb-hotbar-panel-bg) var(--sb-hotbar-opacity), transparent);
    border: 1px solid var(--sb-hotbar-border);
    border-radius: var(--sb-comp-radius, var(--sb-radius));
  }

  .overlay-message {
    box-sizing: border-box;
    margin: 0 auto 8px;
    padding: 4px 8px;
    text-align: center;
    color: var(--sb-comp-text, var(--sb-text));
    background-color: color-mix(in srgb, var(--sb-hotbar-panel-bg) var(--sb-hotbar-opacity), transparent);
    border: 1px solid var(--sb-hotbar-border);
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    overflow: hidden;
  }
</style>
