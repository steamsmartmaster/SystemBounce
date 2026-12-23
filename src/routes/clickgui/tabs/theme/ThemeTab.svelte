<script lang="ts">
    /**
     * SystemBounce — Theme preferences window.
     *
     * A System 6 control panel that edits the same values as HUD → Themes in
     * the native module settings. Every control writes the root `--sb-*`
     * variables through the theme store, so the whole client updates while
     * the user is still dragging the colour picker or opacity slider.
     */
    import {onDestroy, onMount} from "svelte";
    import {
        DEFAULT_THEME_SETTINGS,
        themeSchema,
        type ComponentRadius,
        type FontScale,
        type ThemeMode,
        type ThemeSettings,
    } from "../../../../theme/theme_config";
    import {
        initTheme,
        previewThemeSettings,
        resetThemeSettings,
        resolvedThemeMode,
        themeReady,
        themeSettings,
        themeSyncError,
        updateThemeSettings,
    } from "../../../../theme/theme_store";
    import {scaleFactor} from "../../clickgui_store";

    type ColorKey = "lightBackground" | "lightBorder" | "darkBackground" | "darkBorder" | "accent";

    interface ColorRow {
        key: ColorKey;
        label: string;
        hint: string;
        description: string;
        mode: "light" | "dark" | "both";
    }

    const colorDefs: Array<{key: ColorKey; hint: string; mode: ColorRow["mode"]}> = [
        {key: "lightBackground", hint: "Paper stock · panels, HUD, title bars", mode: "light"},
        {key: "lightBorder", hint: "Ink line · 1px borders & rules", mode: "light"},
        {key: "darkBackground", hint: "Deep charcoal · panels, HUD, title bars", mode: "dark"},
        {key: "darkBorder", hint: "Mid-grey ink · 1px borders & rules", mode: "dark"},
        {key: "accent", hint: "Selection, focus & emphasis", mode: "both"},
    ];

    const colorRows: ColorRow[] = colorDefs.map(def => {
        const schema = themeSchema.find(setting => setting.key === def.key);
        return {
            ...def,
            label: schema?.label ?? def.key,
            description: schema?.description ?? "",
        };
    });

    const modeOptions: Array<{value: ThemeMode; label: string; sub: string; icon: "auto" | "light" | "dark"}> = [
        {value: "auto", label: "Auto", sub: "Follow OS", icon: "auto"},
        {value: "light", label: "Light", sub: "Warm paper", icon: "light"},
        {value: "dark", label: "Dark", sub: "Ink charcoal", icon: "dark"},
    ];

    const fontOptions: Array<{value: FontScale; label: string}> = [
        {value: "0.85", label: "0.85×"},
        {value: "1.0", label: "1.0×"},
        {value: "1.15", label: "1.15×"},
    ];

    const radiusOptions: Array<{value: ComponentRadius; label: string}> = [
        {value: "0", label: "0 px"},
        {value: "2", label: "2 px"},
        {value: "4", label: "4 px"},
    ];

    let resetArmed = false;
    let resetTimer: ReturnType<typeof setTimeout> | null = null;

    onMount(() => {
        initTheme();
    });

    onDestroy(() => {
        if (resetTimer) {
            clearTimeout(resetTimer);
        }
    });

    function colorValue(key: ColorKey): string {
        return String($themeSettings[key]);
    }

    function hexOf(key: ColorKey): string {
        return colorValue(key).toUpperCase();
    }

    function differs(key: keyof ThemeSettings): boolean {
        return String($themeSettings[key]).toLowerCase() !== String(DEFAULT_THEME_SETTINGS[key]).toLowerCase();
    }

    function colorPatch(key: ColorKey, value: string): Partial<ThemeSettings> {
        return {[key]: value} as Partial<ThemeSettings>;
    }

    async function commit(patch: Partial<ThemeSettings>): Promise<void> {
        try {
            await updateThemeSettings(patch);
        } catch {
            // The error is surfaced through `themeSyncError` in the footer.
        }
    }

    function setMode(value: ThemeMode): void {
        void commit({themeMode: value});
    }

    function setFontScale(value: FontScale): void {
        void commit({fontScale: value});
    }

    function setRadius(value: ComponentRadius): void {
        void commit({componentRadius: value});
    }

    function handlePickerInput(key: ColorKey, event: Event): void {
        const value = (event.currentTarget as HTMLInputElement).value;
        previewThemeSettings(colorPatch(key, value));
    }

    function handlePickerChange(key: ColorKey, event: Event): void {
        const value = (event.currentTarget as HTMLInputElement).value;
        previewThemeSettings(colorPatch(key, value));
        void commit(colorPatch(key, value));
    }

    function handleHexChange(key: ColorKey, event: Event): void {
        const input = event.currentTarget as HTMLInputElement;
        const raw = input.value.trim();
        const valid = /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : null;
        if (!valid) {
            input.value = hexOf(key);
            return;
        }
        input.value = valid.toUpperCase();
        previewThemeSettings(colorPatch(key, valid));
        void commit(colorPatch(key, valid));
    }

    function handleHexKey(key: ColorKey, event: KeyboardEvent): void {
        const input = event.currentTarget as HTMLInputElement;
        if (event.key === "Enter") {
            event.preventDefault();
            input.blur();
        } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            input.value = hexOf(key);
            input.blur();
        }
    }

    function handleOpacityInput(event: Event): void {
        const value = Math.max(0, Math.min(100, Math.round(Number((event.currentTarget as HTMLInputElement).value))));
        previewThemeSettings({hudOpacity: value});
    }

    function handleOpacityChange(event: Event): void {
        const value = Math.max(0, Math.min(100, Math.round(Number((event.currentTarget as HTMLInputElement).value))));
        void commit({hudOpacity: value});
    }

    function handleResetClick(): void {
        if (!resetArmed) {
            resetArmed = true;
            if (resetTimer) {
                clearTimeout(resetTimer);
            }
            resetTimer = setTimeout(() => {
                resetArmed = false;
                resetTimer = null;
            }, 4000);
            return;
        }
        if (resetTimer) {
            clearTimeout(resetTimer);
            resetTimer = null;
        }
        resetArmed = false;
        void (async () => {
            try {
                await resetThemeSettings();
            } catch {
                // The error is surfaced through `themeSyncError` in the footer.
            }
        })();
    }

    function backToClickGui(): void {
        window.dispatchEvent(new CustomEvent("sb-theme-back"));
    }

    function handleKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented) {
            return;
        }
        if (event.key === "Escape") {
            event.preventDefault();
            backToClickGui();
        }
    }

    $: syncMessage = $themeSyncError
        ? "Saved locally · client sync unavailable"
        : $themeReady
          ? "Synced with HUD settings"
          : "Reading client theme…";
</script>

<svelte:window onkeydown={handleKeydown}/>

<div class="theme-tab" style="--theme-tab-scale: {$scaleFactor / 2}">
    <div class="theme-window" role="dialog" aria-modal="false" aria-label="SystemBounce theme settings">
        <!-- System 6 title bar: stripes, caption, square close box. -->
        <header class="titlebar">
            <span class="stripes" aria-hidden="true"></span>
            <span class="caption">
                <span class="caption-mark" aria-hidden="true"></span>
                SystemBounce — Theme
            </span>
            <span class="stripes" aria-hidden="true"></span>
            <button class="close-box" type="button" onclick={backToClickGui} title="Back to ClickGUI (Esc)" aria-label="Back to ClickGUI">
                <svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
                    <path d="M2 2l6 6M8 2l-6 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/>
                </svg>
            </button>
        </header>

        <div class="infobar">
            <span class="infobar-item">
                <span class="led" class:ink={$resolvedThemeMode === "dark"} aria-hidden="true"></span>
                {$resolvedThemeMode === "dark" ? "Ink" : "Paper"} active
            </span>
            <span class="infobar-sep" aria-hidden="true">/</span>
            <span class="infobar-item">Mode {$themeSettings.themeMode}</span>
            <span class="infobar-sep" aria-hidden="true">/</span>
            <span class="infobar-item">System 6 · Monochrome</span>
            <span class="infobar-right" title="These values are the HUD module's Themes settings.">HUD → Themes</span>
        </div>

        <div class="body">
            <div class="controls">
                <!-- 01 — Mode -->
                <section class="group" aria-labelledby="sb-mode-heading">
                    <div class="group-head">
                        <span class="num" aria-hidden="true">01</span>
                        <h2 id="sb-mode-heading">Mode</h2>
                        <span class="rule" aria-hidden="true"></span>
                        <span class="group-meta">{$resolvedThemeMode === "dark" ? "INK" : "PAPER"}</span>
                    </div>

                    <div class="mode-row" role="group" aria-label="Theme mode">
                        {#each modeOptions as option (option.value)}
                            <button
                                    class="mode-button"
                                    class:active={$themeSettings.themeMode === option.value}
                                    type="button"
                                    aria-pressed={$themeSettings.themeMode === option.value}
                                    onclick={() => setMode(option.value)}
                            >
                                <span class="mode-icon" aria-hidden="true">
                                    {#if option.icon === "light"}
                                        <svg viewBox="0 0 16 16" focusable="false">
                                            <circle cx="8" cy="8" r="2.5" fill="currentColor"/>
                                            <path d="M8 1.2v2M8 12.8v2M1.2 8h2M12.8 8h2M3.2 3.2l1.4 1.4M11.4 11.4l1.4 1.4M12.8 3.2l-1.4 1.4M4.6 11.4l-1.4 1.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="square"/>
                                        </svg>
                                    {:else if option.icon === "dark"}
                                        <svg viewBox="0 0 16 16" focusable="false">
                                            <path d="M12.8 9.9A5.4 5.4 0 0 1 6.1 3.2a5.6 5.6 0 1 0 6.7 6.7Z" fill="currentColor"/>
                                        </svg>
                                    {:else}
                                        <svg viewBox="0 0 16 16" focusable="false">
                                            <rect x="1.5" y="1.5" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.2"/>
                                            <path d="M8 1.5v13" fill="none" stroke="currentColor" stroke-width="1.2"/>
                                            <rect x="8" y="1.5" width="6.5" height="13" fill="currentColor"/>
                                        </svg>
                                    {/if}
                                </span>
                                <span class="mode-text">
                                    <span class="mode-name">{option.label}</span>
                                    <span class="mode-sub">{option.sub}</span>
                                </span>
                                <span class="mode-check" aria-hidden="true"></span>
                            </button>
                        {/each}
                    </div>

                    <p class="note">
                        Switching only swaps CSS variables on the document root. HUD, ClickGUI and menus change in
                        place — nothing remounts, and per-component overrides stay on top.
                    </p>
                </section>

                <!-- 02 — Palette -->
                <section class="group" aria-labelledby="sb-palette-heading">
                    <div class="group-head">
                        <span class="num" aria-hidden="true">02</span>
                        <h2 id="sb-palette-heading">Palette</h2>
                        <span class="rule" aria-hidden="true"></span>
                        <span class="group-meta">{$resolvedThemeMode === "dark" ? "INK" : "PAPER"}</span>
                    </div>

                    <div class="color-list">
                        {#each colorRows as row (row.key)}
                            <div class="color-row" class:current={row.mode === $resolvedThemeMode} title={row.description}>
                                <div class="color-meta">
                                    <div class="color-title">
                                        <span class="color-label">{row.label}</span>
                                        {#if row.mode === $resolvedThemeMode}
                                            <span class="flag flag-live">Active</span>
                                        {/if}
                                        {#if row.key === "accent"}
                                            <span class="flag">{differs("accent") ? "Custom" : "Auto"}</span>
                                        {/if}
                                    </div>
                                    <span class="color-hint">{row.hint}</span>
                                </div>

                                <div class="color-controls">
                                    <label class="swatch" style="--swatch: {colorValue(row.key)}" title="Pick {row.label}">
                                        <input
                                                type="color"
                                                value={colorValue(row.key)}
                                                oninput={(event) => handlePickerInput(row.key, event)}
                                                onchange={(event) => handlePickerChange(row.key, event)}
                                                aria-label={`Pick ${row.label}`}
                                        />
                                    </label>
                                    <input
                                            class="hex-input"
                                            type="text"
                                            value={hexOf(row.key)}
                                            maxlength="7"
                                            spellcheck="false"
                                            autocomplete="off"
                                            aria-label={`${row.label} hex value`}
                                            onchange={(event) => handleHexChange(row.key, event)}
                                            onkeydown={(event) => handleHexKey(row.key, event)}
                                    />
                                    <button
                                            class="reset-mini"
                                            class:dirty={differs(row.key)}
                                            type="button"
                                            disabled={!differs(row.key)}
                                            onclick={() => void commit(colorPatch(row.key, DEFAULT_THEME_SETTINGS[row.key] as string))}
                                            title={differs(row.key) ? `Reset ${row.label}` : "Default"}
                                            aria-label={`Reset ${row.label}`}
                                    >
                                        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                                            <path d="M3 3v4h4M3.4 7A5.2 5.2 0 1 1 5 11.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        {/each}
                    </div>

                    <p class="note">
                        Paper and ink are tuned independently. The accent defaults to <span class="mono-inline">#2B59D9</span> on
                        paper and <span class="mono-inline">#8FA9FF</span> on ink; pick a custom accent to use one colour for
                        both palettes.
                    </p>
                </section>

                <!-- 03 — Type & shape -->
                <section class="group" aria-labelledby="sb-type-heading">
                    <div class="group-head">
                        <span class="num" aria-hidden="true">03</span>
                        <h2 id="sb-type-heading">Type &amp; Shape</h2>
                        <span class="rule" aria-hidden="true"></span>
                        <span class="group-meta">{$themeSettings.fontScale}× · {$themeSettings.componentRadius}px</span>
                    </div>

                    <div class="field-row">
                        <div class="field-meta">
                            <span class="field-label">Font Scale</span>
                            <span class="field-hint">UI &amp; HUD type size</span>
                        </div>
                        <div class="segmented" role="group" aria-label="Font scale">
                            {#each fontOptions as option (option.value)}
                                <button
                                        class="seg-button"
                                        class:active={$themeSettings.fontScale === option.value}
                                        type="button"
                                        aria-pressed={$themeSettings.fontScale === option.value}
                                        onclick={() => setFontScale(option.value)}
                                >
                                    {option.label}
                                </button>
                            {/each}
                        </div>
                    </div>

                    <div class="field-row">
                        <div class="field-meta">
                            <span class="field-label">Component Radius</span>
                            <span class="field-hint">0 px keeps the hard system edges</span>
                        </div>
                        <div class="segmented" role="group" aria-label="Component radius">
                            {#each radiusOptions as option (option.value)}
                                <button
                                        class="seg-button"
                                        class:active={$themeSettings.componentRadius === option.value}
                                        type="button"
                                        aria-pressed={$themeSettings.componentRadius === option.value}
                                        onclick={() => setRadius(option.value)}
                                >
                                    {option.label}
                                </button>
                            {/each}
                        </div>
                    </div>

                    <div class="field-row field-row-opacity">
                        <div class="field-meta">
                            <span class="field-label">HUD Background Opacity</span>
                            <span class="field-hint">Explicit per-component colours still win</span>
                        </div>
                        <div class="opacity-control">
                            <input
                                    class="slider"
                                    type="range"
                                    min="0"
                                    max="100"
                                    step="1"
                                    value={$themeSettings.hudOpacity}
                                    style="--sb-slider-fill: {$themeSettings.hudOpacity}%"
                                    aria-label="HUD background opacity"
                                    oninput={handleOpacityInput}
                                    onchange={handleOpacityChange}
                            />
                            <output class="opacity-value">{$themeSettings.hudOpacity}%</output>
                        </div>
                    </div>

                    <div class="spec-strip" aria-label="Bundled fonts">
                        <span><b>Native</b> Monaco Regular</span>
                        <span><b>Display</b> ChicagoFLF</span>
                        <span><b>Body</b> Monaco</span>
                        <span><b>Accent</b> ChiKareGo2</span>
                    </div>
                </section>
            </div>

            <!-- Live preview -->
            <aside class="preview" aria-label="Live preview">
                <div class="preview-head">
                    <span class="preview-live"><span class="preview-dot" aria-hidden="true"></span>Live</span>
                    <span class="preview-title">Preview</span>
                    <span class="rule" aria-hidden="true"></span>
                </div>

                <div class="preview-stage">
                    <div class="preview-window">
                        <div class="pw-titlebar">
                            <span class="pw-stripes" aria-hidden="true"></span>
                            <span class="pw-caption">Target</span>
                            <span class="pw-stripes" aria-hidden="true"></span>
                            <span class="pw-close" aria-hidden="true"></span>
                        </div>
                        <div class="pw-body">
                            <div class="pw-avatar" aria-hidden="true">S</div>
                            <div class="pw-main">
                                <div class="pw-name-row">
                                    <span class="pw-name">Steve</span>
                                    <span class="pw-hp">16.4</span>
                                </div>
                                <div class="pw-bar" role="presentation">
                                    <span style="width: 62%"></span>
                                </div>
                                <div class="pw-meta">
                                    <span>HP 16.4 / 20</span>
                                    <span>Armor 17</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="preview-list" aria-hidden="true">
                        <div class="pl-row">
                            <span class="pl-bar"></span>
                            <span class="pl-name">KillAura</span>
                            <span class="pl-tag">Switch</span>
                        </div>
                        <div class="pl-row">
                            <span class="pl-bar"></span>
                            <span class="pl-name">Scaffold</span>
                            <span class="pl-tag">Tower</span>
                        </div>
                        <div class="pl-row">
                            <span class="pl-bar"></span>
                            <span class="pl-name">Sprint</span>
                            <span class="pl-tag">Legit</span>
                        </div>
                    </div>

                    <div class="preview-buttons" aria-hidden="true">
                        <span class="pv-btn pv-primary">Apply</span>
                        <span class="pv-btn">Cancel</span>
                        <span class="pv-btn pv-danger">Delete</span>
                    </div>
                </div>

                <div class="token-strip" aria-hidden="true">
                    <div class="token">
                        <span class="token-chip" style="background-color: var(--sb-bg-primary)"></span>
                        <span class="token-name">Paper</span>
                    </div>
                    <div class="token">
                        <span class="token-chip" style="background-color: var(--sb-bg-secondary)"></span>
                        <span class="token-name">Shade</span>
                    </div>
                    <div class="token">
                        <span class="token-chip" style="background-color: var(--sb-bg-inset)"></span>
                        <span class="token-name">Well</span>
                    </div>
                    <div class="token">
                        <span class="token-chip" style="background-color: var(--sb-border)"></span>
                        <span class="token-name">Line</span>
                    </div>
                    <div class="token">
                        <span class="token-chip" style="background-color: var(--sb-text)"></span>
                        <span class="token-name">Ink</span>
                    </div>
                    <div class="token">
                        <span class="token-chip" style="background-color: var(--sb-accent)"></span>
                        <span class="token-name">Accent</span>
                    </div>
                </div>

                <p class="preview-caption">
                    TargetHud, ArrayList and hard buttons, live. Per-component overrides sit above these tokens; the
                    opacity slider only moves the default HUD surface.
                </p>
            </aside>
        </div>

        <footer class="footer">
            <div class="status" class:status-warn={$themeSyncError} title={$themeSyncError ?? ""}>
                <span class="status-led" class:warn={$themeSyncError} class:idle={!$themeReady && !$themeSyncError} aria-hidden="true"></span>
                <span>{syncMessage}</span>
            </div>
            <div class="footer-actions">
                <span class="footer-hint">Esc / close box → ClickGUI</span>
                <button
                        class="ghost-button"
                        class:armed={resetArmed}
                        type="button"
                        onclick={handleResetClick}
                        title="Resets background, border, accent, font scale, radius and HUD opacity to the SystemBounce defaults."
                >
                    {resetArmed ? "Confirm reset" : "Reset defaults"}
                </button>
            </div>
        </footer>
    </div>
</div>

<style lang="scss">
  .theme-tab {
    position: absolute;
    inset: 0;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: calc(46px * var(--theme-tab-scale, 1) + 18px) 24px 24px;
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    line-height: 1.45;
    z-index: 5;
  }

  .theme-window {
    width: min(980px, 100%);
    background-color: var(--sb-bg-primary);
    border: 1px solid var(--sb-border);
    border-radius: var(--sb-radius);
    box-shadow:
        0 0 0 1px var(--sb-bg-primary),
        0 0 0 2px var(--sb-border-subtle),
        6px 6px 0 var(--sb-shadow);
    overflow: hidden;
  }

  /* ---- Title bar ------------------------------------------------------- */

  .titlebar {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 34px;
    padding: 0 7px 0 0;
    background-color: var(--sb-titlebar-bg);
    color: var(--sb-titlebar-text);
    border-bottom: 1px solid var(--sb-border);
    font-family: var(--sb-font-display);
  }

  .caption {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    flex: 0 0 auto;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.045em;
    line-height: 1;
    white-space: nowrap;
  }

  .caption-mark {
    width: 9px;
    height: 9px;
    background-color: var(--sb-titlebar-accent);
    border: 1px solid var(--sb-border);
    box-shadow: inset 0 0 0 2px var(--sb-titlebar-bg);
    flex: 0 0 auto;
  }

  .stripes {
    flex: 1 1 24px;
    height: 18px;
    min-width: 18px;
    background-image: repeating-linear-gradient(
        to bottom,
        var(--sb-titlebar-stripe) 0,
        var(--sb-titlebar-stripe) 1px,
        transparent 1px,
        transparent 3px
    );
    opacity: 0.55;
  }

  .close-box {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    padding: 0;
    background-color: var(--sb-bg-primary);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 1px 1px 0 var(--sb-shadow);
    cursor: pointer;
    transition: background-color 110ms ease-out, color 110ms ease-out, transform 110ms ease-out;

    svg {
      width: 9px;
      height: 9px;
    }

    &:hover {
      background-color: var(--sb-accent);
      color: var(--sb-accent-text);
    }

    &:active {
      transform: translate(1px, 1px);
      box-shadow: none;
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 2px;
    }
  }

  /* ---- Status strip ---------------------------------------------------- */

  .infobar {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
    padding: 4px 12px;
    background-color: var(--sb-bg-secondary);
    border-bottom: 1px solid var(--sb-border);
    color: var(--sb-text-muted);
    font-family: var(--sb-font-display);
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    line-height: 1;
    white-space: nowrap;
  }

  .infobar-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--sb-text);
  }

  .infobar-sep {
    color: var(--sb-border-subtle);
    font-family: var(--sb-font-mono);
    opacity: 0.9;
  }

  .infobar-right {
    margin-left: auto;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    letter-spacing: 0.06em;
  }

  .led {
    width: 7px;
    height: 7px;
    background-color: var(--sb-accent);
    border: 1px solid var(--sb-border);
    flex: 0 0 auto;
  }

  .led.ink {
    background-color: var(--sb-text);
  }

  /* ---- Layout ---------------------------------------------------------- */

  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 292px;
    gap: 20px;
    padding: 16px 18px 18px;
    align-items: start;
  }

  .controls {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }

  .group {
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-width: 0;
  }

  .group-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 18px;
  }

  .num {
    display: inline-grid;
    place-items: center;
    min-width: 22px;
    height: 18px;
    padding: 0 4px;
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border);
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    line-height: 1;
    letter-spacing: 0.04em;
    flex: 0 0 auto;
  }

  .group-head h2 {
    margin: 0;
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    line-height: 1;
    white-space: nowrap;
  }

  .rule {
    flex: 1 1 auto;
    height: 1px;
    background-color: var(--sb-border-subtle);
    min-width: 10px;
  }

  .group-meta {
    flex: 0 0 auto;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    line-height: 1;
  }

  .note {
    margin: 0;
    padding-left: 8px;
    border-left: 2px solid var(--sb-border-subtle);
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: calc(10px * var(--sb-font-scale));
    line-height: 1.5;
  }

  .mono-inline {
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    letter-spacing: 0.02em;
    padding: 1px 3px;
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border-subtle);
    white-space: nowrap;
  }

  /* ---- Mode buttons ---------------------------------------------------- */

  .mode-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .mode-button {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 8px 9px;
    background-color: var(--sb-bg-secondary);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 2px 2px 0 var(--sb-shadow);
    font-family: var(--sb-font-mono);
    text-align: left;
    cursor: pointer;
    transition:
        background-color 120ms ease-out,
        color 120ms ease-out,
        transform 120ms ease-out,
        box-shadow 120ms ease-out;

    &:hover {
      background-color: var(--sb-bg-raised);
    }

    &:active {
      transform: translate(1px, 1px);
      box-shadow: 1px 1px 0 var(--sb-shadow);
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 2px;
    }

    &.active {
      background-color: var(--sb-accent);
      color: var(--sb-accent-text);
      box-shadow: 2px 2px 0 var(--sb-shadow);

      .mode-icon {
        color: var(--sb-accent-text);
      }

      .mode-sub {
        color: var(--sb-accent-text);
        opacity: 0.78;
      }

      .mode-check {
        background-color: currentColor;
        box-shadow: inset 0 0 0 2px var(--sb-accent);
        border-color: currentColor;
      }
    }
  }

  .mode-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    flex: 0 0 auto;
    color: var(--sb-text);

    svg {
      width: 16px;
      height: 16px;
      display: block;
    }
  }

  .mode-text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    flex: 1 1 auto;
  }

  .mode-name {
    font-family: var(--sb-font-display);
    font-size: calc(12px * var(--sb-font-scale));
    font-weight: 600;
    line-height: 1;
    letter-spacing: 0.03em;
    white-space: nowrap;
/* no overflow */
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mode-sub {
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 8px;
    line-height: 1;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mode-check {
    flex: 0 0 auto;
    width: 9px;
    height: 9px;
    border: 1px solid var(--sb-border);
    background-color: transparent;
    border-radius: 0;
  }

  /* ---- Palette rows ---------------------------------------------------- */

  .color-list {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    background-color: var(--sb-bg-secondary);
    overflow: hidden;
  }

  .color-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 6px 8px 6px 10px;
    border-bottom: 1px solid var(--sb-border-subtle);

    &:last-child {
      border-bottom: 0;
    }

    &.current {
      background-color: var(--sb-bg-primary);

      .color-label::before {
        background-color: var(--sb-accent);
      }
    }
  }

  .color-meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1 1 auto;
    min-width: 0;
  }

  .color-title {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .color-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 600;
    letter-spacing: 0.035em;
    line-height: 1.1;
    white-space: nowrap;

    &::before {
      content: "";
      width: 4px;
      height: 4px;
      background-color: var(--sb-border-subtle);
      flex: 0 0 auto;
    }
  }

  .color-hint {
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    line-height: 1.2;
    letter-spacing: 0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .flag {
    flex: 0 0 auto;
    padding: 2px 4px;
    border: 1px solid var(--sb-border-subtle);
    background-color: var(--sb-bg-inset);
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 7px;
    line-height: 1;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .flag-live {
    border-color: var(--sb-accent);
    background-color: var(--sb-accent-soft);
    color: var(--sb-accent);
  }

  .color-controls {
    display: flex;
    align-items: center;
    gap: 5px;
    flex: 0 0 auto;
  }

  .swatch {
    position: relative;
    display: block;
    width: 34px;
    height: 26px;
    padding: 0;
    background-color: var(--swatch, var(--sb-bg-primary));
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: inset 0 0 0 2px var(--sb-bg-primary), 1px 1px 0 var(--sb-shadow);
    cursor: pointer;
    overflow: hidden;

    input[type="color"] {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      padding: 0;
      border: 0;
      opacity: 0;
      cursor: pointer;
      background: transparent;
    }

    &:focus-within {
      outline: 1px solid var(--sb-accent);
      outline-offset: 2px;
    }
  }

  .hex-input {
    width: 68px;
    height: 26px;
    padding: 0 6px;
    background-color: var(--sb-bg-inset);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    font-family: var(--sb-font-mono);
    font-size: 10px;
    letter-spacing: 0.04em;
    line-height: 1;
    text-transform: uppercase;

    &:hover {
      background-color: var(--sb-bg-raised);
    }

    &:focus {
      outline: 1px solid var(--sb-accent);
      outline-offset: -2px;
      background-color: var(--sb-bg-primary);
    }
  }

  .reset-mini {
    display: inline-grid;
    place-items: center;
    width: 26px;
    height: 26px;
    padding: 0;
    background-color: var(--sb-bg-secondary);
    color: var(--sb-text-muted);
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    cursor: pointer;
    transition: background-color 110ms ease-out, color 110ms ease-out;

    svg {
      width: 11px;
      height: 11px;
      display: block;
    }

    &:hover:not(:disabled) {
      background-color: var(--sb-bg-raised);
      color: var(--sb-text);
      border-color: var(--sb-border);
    }

    &.dirty {
      color: var(--sb-accent);
      border-color: var(--sb-border);
    }

    &:disabled {
      opacity: 0.38;
      cursor: default;
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 1px;
    }
  }

  /* ---- Type & shape ---------------------------------------------------- */

  .field-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 36px;
    padding: 5px 8px 5px 10px;
    background-color: var(--sb-bg-secondary);
    border: 1px solid var(--sb-border);
    border-radius: 0;
  }

  .field-meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .field-label {
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 600;
    letter-spacing: 0.035em;
    line-height: 1.1;
    white-space: nowrap;
  }

  .field-hint {
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .segmented {
    display: inline-flex;
    flex: 0 0 auto;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    background-color: var(--sb-bg-inset);
    overflow: hidden;
  }

  .seg-button {
    min-width: 48px;
    height: 26px;
    padding: 0 9px;
    background-color: transparent;
    color: var(--sb-text-muted);
    border: 0;
    border-right: 1px solid var(--sb-border);
    border-radius: 0;
    font-family: var(--sb-font-mono);
    font-size: 10px;
    line-height: 1;
    letter-spacing: 0.02em;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 110ms ease-out, color 110ms ease-out;

    &:last-child {
      border-right: 0;
    }

    &:hover {
      background-color: var(--sb-bg-raised);
      color: var(--sb-text);
    }

    &.active {
      background-color: var(--sb-accent);
      color: var(--sb-accent-text);
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: -3px;
    }
  }

  .field-row-opacity {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .opacity-control {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 190px;
    min-width: 170px;
    max-width: 290px;
    justify-content: flex-end;
  }

  .slider {
    -webkit-appearance: none;
    appearance: none;
    flex: 1 1 auto;
    width: 100%;
    min-width: 100px;
    height: 20px;
    margin: 0;
    padding: 0;
    background: transparent;
    border: 0;
    cursor: ew-resize;

    &::-webkit-slider-runnable-track {
      height: 12px;
      background: linear-gradient(
          to right,
          var(--sb-accent) 0,
          var(--sb-accent) var(--sb-slider-fill, 0%),
          var(--sb-bg-inset) var(--sb-slider-fill, 0%),
          var(--sb-bg-inset) 100%
      );
      border: 1px solid var(--sb-border);
      border-radius: 0;
    }

    &::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 12px;
      height: 20px;
      margin-top: -5px;
      background-color: var(--sb-bg-raised);
      border: 1px solid var(--sb-border);
      border-radius: 0;
      box-shadow: 1px 1px 0 var(--sb-shadow);
      cursor: ew-resize;
    }

    &::-moz-range-track {
      height: 12px;
      background-color: var(--sb-bg-inset);
      border: 1px solid var(--sb-border);
      border-radius: 0;
    }

    &::-moz-range-progress {
      height: 12px;
      background-color: var(--sb-accent);
      border: 1px solid var(--sb-border);
      border-radius: 0;
    }

    &::-moz-range-thumb {
      width: 12px;
      height: 20px;
      background-color: var(--sb-bg-raised);
      border: 1px solid var(--sb-border);
      border-radius: 0;
      box-shadow: 1px 1px 0 var(--sb-shadow);
      cursor: ew-resize;
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 3px;
    }
  }

  .opacity-value {
    flex: 0 0 auto;
    min-width: 46px;
    padding: 5px 6px;
    background-color: var(--sb-bg-inset);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    font-family: var(--sb-font-mono);
    font-size: 10px;
    line-height: 1;
    text-align: right;
    letter-spacing: 0.02em;
  }

  .spec-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    padding-top: 7px;
    border-top: 1px dashed var(--sb-border-subtle);
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 8px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    line-height: 1.4;

    b {
      color: var(--sb-text);
      font-weight: 400;
      margin-right: 3px;
    }

    span:first-child b {
      color: var(--sb-accent);
    }
  }

  /* ---- Preview --------------------------------------------------------- */

  .preview {
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-width: 0;
  }

  .preview-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 18px;
  }

  .preview-live {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 5px;
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border);
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: 8px;
    line-height: 1;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    flex: 0 0 auto;
  }

  .preview-dot {
    width: 5px;
    height: 5px;
    background-color: var(--sb-success);
    border: 1px solid var(--sb-border);
    flex: 0 0 auto;
  }

  .preview-title {
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    line-height: 1;
    white-space: nowrap;
  }

  .preview-stage {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 11px;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    background-color: var(--sb-bg-secondary);
    background-image:
        linear-gradient(color-mix(in srgb, var(--sb-border-subtle) 34%, transparent) 1px, transparent 1px),
        linear-gradient(90deg, color-mix(in srgb, var(--sb-border-subtle) 34%, transparent) 1px, transparent 1px);
    background-size: 8px 8px;
    overflow: hidden;
  }

  .preview-window {
    border: 1px solid var(--sb-border);
    border-radius: var(--sb-radius);
    background-color: var(--sb-bg-primary);
    box-shadow: 2px 2px 0 color-mix(in srgb, var(--sb-shadow) 42%, transparent);
    overflow: hidden;
  }

  .pw-titlebar {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 20px;
    padding: 0 5px;
    background-color: var(--sb-titlebar-bg);
    color: var(--sb-titlebar-text);
    border-bottom: 1px solid var(--sb-border);
    font-family: var(--sb-font-display);
    font-size: 8px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    line-height: 1;
  }

  .pw-caption {
    flex: 0 0 auto;
    font-weight: 600;
  }

  .pw-stripes {
    flex: 1 1 12px;
    height: 10px;
    min-width: 8px;
    background-image: repeating-linear-gradient(
        to bottom,
        var(--sb-titlebar-stripe) 0,
        var(--sb-titlebar-stripe) 1px,
        transparent 1px,
        transparent 3px
    );
    opacity: 0.55;
  }

  .pw-close {
    flex: 0 0 auto;
    width: 8px;
    height: 8px;
    background-color: var(--sb-bg-primary);
    border: 1px solid var(--sb-border);
  }

  .pw-body {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px;
    background-color: var(--sb-hud-bg);
  }

  .pw-avatar {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    flex: 0 0 auto;
    background-color: var(--sb-bg-inset);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    box-shadow: inset 0 0 0 2px var(--sb-bg-primary);
    font-family: var(--sb-font-display);
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
  }

  .pw-main {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1 1 auto;
    min-width: 0;
  }

  .pw-name-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    line-height: 1;
  }

  .pw-name {
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  .pw-hp {
    color: var(--sb-accent);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    line-height: 1;
  }

  .pw-bar {
    height: 7px;
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    overflow: hidden;

    span {
      display: block;
      height: 100%;
      background-color: var(--sb-danger);
      border-right: 1px solid var(--sb-border);
    }
  }

  .pw-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 7px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    line-height: 1;
    white-space: nowrap;
  }

  .preview-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .pl-row {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 22px;
    padding: 0 6px 0 0;
    background-color: var(--sb-hud-bg);
    border: 1px solid var(--sb-border);
    border-radius: var(--sb-radius);
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    line-height: 1;
    letter-spacing: 0.02em;
    overflow: hidden;
  }

  .pl-bar {
    width: 3px;
    align-self: stretch;
    background-color: var(--sb-accent);
    flex: 0 0 auto;
  }

  .pl-name {
    flex: 1 1 auto;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--sb-font-display);
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.035em;
    text-transform: uppercase;
  }

  .pl-tag {
    flex: 0 0 auto;
    padding: 2px 4px;
    background-color: var(--sb-accent-soft);
    color: var(--sb-accent);
    border: 1px solid var(--sb-border-subtle);
    font-family: var(--sb-font-mono);
    font-size: 7px;
    line-height: 1;
    letter-spacing: 0.03em;
  }

  .preview-buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .pv-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 24px;
    padding: 0 9px;
    background-color: var(--sb-bg-raised);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    border-radius: var(--sb-radius);
    box-shadow: 2px 2px 0 var(--sb-shadow);
    font-family: var(--sb-font-display);
    font-size: 9px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .pv-primary {
    background-color: var(--sb-accent);
    color: var(--sb-accent-text);
  }

  .pv-danger {
    color: var(--sb-danger);
    border-color: var(--sb-danger);
  }

  .token-strip {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 4px;
  }

  .token {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .token-chip {
    display: block;
    height: 12px;
    border: 1px solid var(--sb-border);
    border-radius: 0;
  }

  .token-name {
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 7px;
    line-height: 1.2;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .preview-caption {
    margin: 0;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    line-height: 1.5;
  }

  /* ---- Footer ---------------------------------------------------------- */

  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 14px;
    min-height: 42px;
    padding: 7px 12px;
    background-color: var(--sb-bg-secondary);
    border-top: 1px solid var(--sb-border);
  }

  .status {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 9px;
    line-height: 1.3;
    letter-spacing: 0.02em;

    &.status-warn {
      color: var(--sb-warning);
    }
  }

  .status-led {
    width: 7px;
    height: 7px;
    flex: 0 0 auto;
    background-color: var(--sb-success);
    border: 1px solid var(--sb-border);

    &.warn {
      background-color: var(--sb-warning);
    }

    &.idle {
      background-color: var(--sb-border-subtle);
    }
  }

  .footer-actions {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex: 0 0 auto;
  }

  .footer-hint {
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: 8px;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  .ghost-button {
    height: 26px;
    padding: 0 10px;
    background-color: var(--sb-bg-primary);
    color: var(--sb-text);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 2px 2px 0 var(--sb-shadow);
    font-family: var(--sb-font-display);
    font-size: 9px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    white-space: nowrap;
    cursor: pointer;
    transition:
        background-color 110ms ease-out,
        color 110ms ease-out,
        transform 110ms ease-out,
        box-shadow 110ms ease-out;

    &:hover {
      background-color: var(--sb-bg-raised);
    }

    &:active {
      transform: translate(1px, 1px);
      box-shadow: 1px 1px 0 var(--sb-shadow);
    }

    &.armed {
      background-color: var(--sb-danger);
      color: var(--sb-text-inverse);
      border-color: var(--sb-border);
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 2px;
    }
  }

  /* ---- Responsive ------------------------------------------------------ */

  @media (max-width: 860px) {
    .body {
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
    }

    .preview {
      max-width: 420px;
      width: 100%;
    }
  }

  @media (max-width: 620px) {
    .theme-tab {
      padding-left: 12px;
      padding-right: 12px;
    }

    .body {
      padding: 12px;
    }

    .infobar-item:nth-of-type(n + 3),
    .infobar-sep:nth-of-type(n + 2) {
      display: none;
    }

    .mode-row {
      grid-template-columns: minmax(0, 1fr);
    }

    .color-row {
      flex-wrap: wrap;
    }

    .field-row {
      flex-wrap: wrap;
    }

    .footer-hint {
      display: none;
    }
  }
</style>
