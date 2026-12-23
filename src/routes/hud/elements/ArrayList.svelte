<script lang="ts">
    import {onMount, tick} from "svelte";
    import type {Module} from "../../../integration/types";
    import {getModules} from "../../../integration/rest";
    import {listen} from "../../../integration/ws";
    import {getTextWidth} from "../../../integration/text_measurement";
    import {flip} from "svelte/animate";
    import {fly} from "svelte/transition";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import {componentStyleAttr} from "../../../theme/component_style";
    import type {HudArrayListSettings} from "../components";

    type ArrayListSettings = HudArrayListSettings & {
        background?: number | string;
        border?: number | string;
        textColor?: number | string;
        accentColor?: number | string;
        showAccentBar?: boolean;
        radius?: string | number;
        doubleBorder?: boolean;
    };

    type ArrayListEntry = Module & {width: number};

    export let settings: Record<string, any> = {};

    let cSettings: ArrayListSettings = settings as ArrayListSettings;

    /*
     * Canvas text measurement has to use the exact same face and size as the
     * stylesheet, otherwise the width ordering drifts from what is painted.
     * .module uses the display face at 13px and .tag uses Monaco at 10px,
     * both scaled by --sb-font-scale.
     */
    const NAME_FONT_SIZE = 13;
    const TAG_FONT_SIZE = 11;
    const DISPLAY_FONT_STACK = '"ChicagoFLF", "Chicago", "Monaco", monospace';
    const MONO_FONT_STACK = '"Monaco", "ChicagoFLF", monospace';
    // Horizontal padding of a row (8px left + 10px right) and the tag chip's
    // own 2 x 4px padding; both are constant so they can be folded into the
    // measured width.
    const ROW_PADDING_X = 18;
    const TAG_PADDING_X = 8;

    function currentFontScale(): number {
        if (typeof window === "undefined") {
            return 1;
        }

        const raw = getComputedStyle(document.documentElement).getPropertyValue("--sb-font-scale").trim();
        const parsed = parseFloat(raw);

        return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    }

    function measureRow(formattedName: string, tag: string | null, showTags: boolean): number {
        const scale = currentFontScale();
        const nameWidth = getTextWidth(
            formattedName.toUpperCase(),
            `400 ${NAME_FONT_SIZE * scale}px ${DISPLAY_FONT_STACK}`
        );

        if (!showTags || !tag) {
            return nameWidth + ROW_PADDING_X;
        }

        const tagWidth = getTextWidth(
            tag.toUpperCase(),
            `400 ${TAG_FONT_SIZE * scale}px ${MONO_FONT_STACK}`
        );

        // gap (6px * scale) + chip padding + measured tag text.
        return nameWidth + 6 * scale + TAG_PADDING_X + tagWidth + ROW_PADDING_X;
    }

    let enabledModules: ArrayListEntry[] = [];

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});
    $: showTags = cSettings.showTags ?? true;
    $: showAccentBar = cSettings.showAccentBar ?? true;
    $: alignLeft = cSettings.itemAlignment === "Left";
    $: flyX = alignLeft ? -46 : 46;

    async function updateEnabledModules() {
        const modules = await getModules();
        const current = cSettings ?? ({} as ArrayListSettings);
        const tagsEnabled = current.showTags ?? true;

        // Wait for the display/mono faces so the measured widths match the
        // rendered widths on the first frame.
        if (typeof document !== "undefined" && document.fonts?.ready) {
            await document.fonts.ready;
        }

        const modulesWithWidths: ArrayListEntry[] = modules
            .filter(m => m.enabled && !m.hidden)
            .map(module => {
                const formattedName = $spaceSeperatedNames ? convertToSpacedString(module.name) : module.name;
                const tag = module.tag ?? null;

                return {
                    ...module,
                    tag,
                    width: measureRow(formattedName, tag, tagsEnabled)
                };
            });

        modulesWithWidths.sort((a, b) => {
            const delta = current.order === "Ascending" ? a.width - b.width : b.width - a.width;

            return delta !== 0 ? delta : a.name.localeCompare(b.name);
        });

        enabledModules = modulesWithWidths;
        await tick();
    }

    $: if (cSettings !== settings) {
        cSettings = settings as ArrayListSettings;
        updateEnabledModules();
    }

    const unsubscribeSpaceSeperatedNames = spaceSeperatedNames.subscribe(async () => {
        await updateEnabledModules();
    });

    onMount(() => {
        updateEnabledModules();

        return () => unsubscribeSpaceSeperatedNames();
    });

    listen("moduleToggle", async () => {
        await updateEnabledModules();
    });

    listen("refreshArrayList", async () => {
        await updateEnabledModules();
    });
</script>

<div
        class="arraylist"
        class:align-left={alignLeft}
        class:no-accent={!showAccentBar}
        style={overrideStyle}
>
    {#each enabledModules as {name, tag} (name)}
        <div
                class="module"
                animate:flip={{duration: 160}}
                transition:fly={{x: flyX, duration: 160}}
        >
            <span class="name">{$spaceSeperatedNames ? convertToSpacedString(name) : name}</span>
            {#if tag && showTags}
                <span class="tag">{tag}</span>
            {/if}
        </div>
    {/each}
</div>

<style lang="scss">

  /*
   * Each entry is its own hard-edged strip whose background + border hug the
   * measured content (name [+ tag]); the strips are stacked with a small gap
   * and aligned to the right (default) or left. No full-width panel backdrop,
   * so short names like "EAGLE" do not carry a wide empty box.
   */
  .arraylist {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    width: max-content;
    color: var(--sb-comp-text, var(--sb-text));
    font-family: var(--sb-font-display);
    font-size: calc(13px * var(--sb-font-scale));
    font-weight: 400;
    line-height: 1.1;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .arraylist.align-left {
    align-items: flex-start;
  }

  .arraylist:empty {
    display: none;
  }

  .module {
    position: relative;
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    gap: calc(6px * var(--sb-font-scale));
    width: fit-content;
    padding: 3px 10px 3px 9px;
    white-space: nowrap;
    overflow: hidden;
    background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    border: 1px solid var(--sb-comp-border, var(--sb-border));
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    box-shadow: var(--sb-comp-inner, none);
  }

  .arraylist.align-left .module {
    justify-content: flex-start;
    padding: 3px 9px 3px 10px;
  }

  /* 2px accent bar on the outer edge of every row (right by default, left
     when the list is left-aligned). */
  .module::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    right: 0;
    width: 2px;
    background-color: var(--sb-comp-accent, var(--sb-accent));
  }

  .arraylist.align-left .module::after {
    right: auto;
    left: 0;
  }

  .arraylist.no-accent .module::after {
    display: none;
  }

  .name {
    min-width: 0;
  }

  .tag {
    font-family: var(--sb-font-mono);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 400;
    letter-spacing: 0.02em;
    line-height: 1.2;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 72%, var(--sb-text-muted));
    background-color: color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 14%, transparent);
    padding: 1px 4px;
    white-space: nowrap;
  }
</style>
