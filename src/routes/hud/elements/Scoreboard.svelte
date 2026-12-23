<script lang="ts">
    import {listen} from "../../../integration/ws";
    import type {PlayerData, Scoreboard, TextComponent as TTextComponent} from "../../../integration/types";
    import TextComponent from "../../menu/common/TextComponent.svelte";
    import type {ClientPlayerDataEvent} from "../../../integration/events";
    import {createGlobalRegex, replaceTextComponent} from "../../../util/regex_replace";
    import type {HudScoreboardSettings} from "../components";
    import {componentStyleAttr} from "../../../theme/component_style";

    export let settings: { [name: string]: any } = {};

    let cSettings: HudScoreboardSettings;

    $: cSettings = settings as HudScoreboardSettings;

    const NEUTRAL_TEXT = "var(--sb-comp-text, var(--sb-text))";

    // Legacy Minecraft colour names are mapped onto SystemBounce tokens so that
    // server scoreboards stay readable in every theme.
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

    // Literal Minecraft palette hexes are also folded onto tokens, so legacy server
    // scoreboards stay readable in paper and charcoal themes.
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

    function themeLegacyString(text: string, fallbackColor: string): TTextComponent {
        const parts = (text.startsWith("§") ? text : `§f${text}`).split("§");
        let color = fallbackColor;
        let bold = false;
        let italic = false;
        let underlined = false;
        let strikethrough = false;
        let obfuscated = false;
        const extra: TTextComponent[] = [];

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

    function themeText(text: TTextComponent | string | null | undefined): TTextComponent | null {
        if (text == null) return null;
        if (typeof text === "string") {
            return themeLegacyString(text, NEUTRAL_TEXT);
        }

        const themed: TTextComponent = {...text, color: themeColor(text.color)};
        if (text.extra) {
            themed.extra = text.extra.map((e) => typeof e === "string"
                ? themeLegacyString(e, themed.color)
                : (themeText(e) ?? {color: themed.color, text: ""}));
        }
        return themed;
    }

    let scoreboard: Scoreboard | null = null;
    let replaceRegex: RegExp | null = null;
    let processedScoreboard: Scoreboard | null = null;

    $: replaceRegex = createGlobalRegex(cSettings?.replaceRegex);
    $: processedScoreboard = processScoreboard(scoreboard, replaceRegex, cSettings?.replaceWith ?? "");
    $: displayScoreboard = processedScoreboard
        ? {
            header: themeText(processedScoreboard.header),
            entries: processedScoreboard.entries.map(({name, score}) => ({
                name: themeText(name) ?? {color: NEUTRAL_TEXT, text: ""},
                score: themeText(score) ?? {color: NEUTRAL_TEXT, text: ""},
            })),
        }
        : null;
    $: doubleBorder = settings?.doubleBorder === true;
    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});
    $: show = cSettings?.show ?? ["Header", "Name", "Score"];

    function processScoreboard(scoreboard: Scoreboard | null, regex: RegExp | null, replacement: string): Scoreboard | null {
        if (!scoreboard || !regex) {
            return scoreboard;
        }

        return {
            header: replaceTextComponent(scoreboard.header, regex, replacement) as TTextComponent,
            entries: scoreboard.entries.map(({name, score}) => ({
                name: replaceTextComponent(name, regex, replacement) as TTextComponent,
                score: replaceTextComponent(score, regex, replacement) as TTextComponent
            }))
        };
    }

    listen("clientPlayerData", (e: ClientPlayerDataEvent) => {
        const playerData: PlayerData = e.playerData;
        scoreboard = playerData.scoreboard;
    });
</script>

{#if displayScoreboard}
    <div class="scoreboard" class:double-border={doubleBorder} style={overrideStyle}>
        <div class="titlebar">
            <span class="close-box" aria-hidden="true"></span>
            <span class="title">Scoreboard</span>
            <span class="stripes" aria-hidden="true"></span>
        </div>
        {#if displayScoreboard.header && show.includes('Header')}
            <div class="header">
                <TextComponent fontSize={14} allowPreformatting={true} inheritedColor={NEUTRAL_TEXT}
                               textComponent={displayScoreboard.header}/>
            </div>
        {/if}
        <div class="entries">
            {#each displayScoreboard.entries as {name, score}}
                <div class="row">
                    {#if show.includes('Name')}
                        <TextComponent fontSize={14} allowPreformatting={true} inheritedColor={NEUTRAL_TEXT}
                                       textComponent={name}/>
                    {/if}
                    {#if show.includes('Score')}
                        <TextComponent fontSize={14} allowPreformatting={true} inheritedColor={NEUTRAL_TEXT}
                                       textComponent={score}/>
                    {/if}
                </div>
            {/each}
        </div>
    </div>
{/if}

<style lang="scss">

  .scoreboard {
    width: max-content;
    overflow: hidden;
    font-size: 14px;
    background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    border: 1px solid var(--sb-comp-border, var(--sb-border));
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
    color: var(--sb-comp-text, var(--sb-text));
  }

  .scoreboard.double-border {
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

  .header {
    text-align: center;
    background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 8%, var(--sb-comp-bg, var(--sb-hud-bg)));
    padding: 4px 8px;
    border-bottom: 1px solid var(--sb-comp-border, var(--sb-border));
    color: var(--sb-comp-text, var(--sb-text));
  }

  .entries {
    background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    padding: 6px 8px;
    color: var(--sb-comp-text, var(--sb-text));
  }

  .row {
    display: flex;
    column-gap: 15px;
    justify-content: space-between;
    align-items: baseline;
    min-height: 14px; // Text component height
  }
</style>
