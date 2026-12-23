<script lang="ts">
    import "@simonwep/pickr/dist/themes/classic.min.css";
    import "./pickr.scss";
    import {createEventDispatcher, onMount} from "svelte";
    import type {ColorSetting, ModuleSetting,} from "../../../integration/types.js";
    import Pickr from "@simonwep/pickr";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import {intToRgba, rgbaToHex, rgbaToInt} from "../../../integration/util";
    import {escapeLayer} from "../../../integration/escape";

    export let setting: ModuleSetting;

    const cSetting = setting as ColorSetting;

    const dispatch = createEventDispatcher();

    let colorPicker: HTMLElement;
    let pickr: Pickr;
    let hidden = true;

    let hex = rgbaToHex(intToRgba(cSetting.value));

    const layer = escapeLayer(() => hidden = true);
    $: layer.setOpen(!hidden);

    onMount(() => {
        pickr = Pickr.create({
            el: colorPicker,
            theme: "classic",
            showAlways: true,
            inline: true,
            default: rgbaToHex(intToRgba(cSetting.value)),

            components: {
                preview: false,
                opacity: true,
                hue: true,

                interaction: {
                    hex: false,
                    rgba: false,
                    hsla: false,
                    hsva: false,
                    cmyk: false,
                    input: false,
                    clear: false,
                    save: false,
                },
            },
        });

        pickr.on("change", (v: any) => {
            hex = v.toHEXA().toString();

            const [r, g, b, a] = v.toRGBA();
            const rgba = [r, g, b, a * 255];

            cSetting.value = rgbaToInt(rgba);
            setting = { ...cSetting };
            dispatch("change");
        });
    });

    /** Parse #rgb / #rgba / #rrggbb / #rrggbbaa into an ARGB integer. */
    function parseHexColor(value: string): number | null {
        let raw = value.trim().replace(/^#/, "");
        if (/^[0-9a-f]{3,4}$/i.test(raw)) {
            raw = raw.split("").map(c => c + c).join("");
        }
        if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(raw)) {
            return null;
        }
        const r = parseInt(raw.slice(0, 2), 16);
        const g = parseInt(raw.slice(2, 4), 16);
        const b = parseInt(raw.slice(4, 6), 16);
        const a = raw.length === 8 ? parseInt(raw.slice(6, 8), 16) : 255;
        return rgbaToInt([r, g, b, a]);
    }

    function handleValueInput() {
        // Keep the inline picker preview in sync while typing.
        pickr?.setColor(hex);

        // Pickr's programmatic setColor() does not emit "change" (only its own
        // slider/input widgets do), so the hex field has to publish the value
        // itself; otherwise typing a colour never reaches the component/HUD
        // settings and the override is lost.
        const next = parseHexColor(hex);
        if (next === null || next === cSetting.value) {
            return;
        }

        cSetting.value = next;
        setting = {...cSetting};
        dispatch("change");
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <div class="value-spot">
        <input
            class="value"
            bind:value={hex}
            on:input={handleValueInput}
        />
        <!-- svelte-ignore a11y_consider_explicit_label -->
        <button
            class="color-pickr-button"
            on:click={() => (hidden = !hidden)}
            style="background-color: {hex};"
        ></button>
    </div>
    <!-- svelte-ignore a11y_consider_explicit_label -->
    <div class="color-picker" class:hidden>
        <!-- svelte-ignore element_invalid_self_closing_tag -->
        <button bind:this={colorPicker} />
    </div>
</div>

<style lang="scss">

    .setting {
        display: grid;
        grid-template-areas:
            "a b"
            "c c";
        padding: 6px 0px;
        align-items: center;
        row-gap: 4px;
    }

    .name {
        grid-area: a;
        font-family: var(--sb-font-mono);
        font-weight: 400;
        color: var(--sb-text);
        font-size: calc(12px * var(--sb-font-scale));
        align-self: center;
    }

    .hidden {
        height: 0px;
        display: none;
    }

    .value {
        font-weight: 400;
        color: var(--sb-text);
        text-align: center;
        font-size: calc(11px * var(--sb-font-scale));
        cursor: text;
        text-transform: uppercase;
        background-color: var(--sb-bg-inset);
        border: 1px solid var(--sb-border-subtle);
        border-radius: 0;
        padding: 2px 4px;
        margin: 0;
        margin-right: 8px;
        margin-left: auto;
        width: 72px;
        font-family: var(--sb-font-mono);
        outline: none;
        box-sizing: border-box;

        &:hover {
            border-color: var(--sb-border);
        }

        &:focus {
            border-color: var(--sb-accent);
            color: var(--sb-accent);
        }
    }

    .value-spot {
        grid-area: b;
        display: flex;

        align-items: center;
    }

    .color-picker {
        grid-area: c;
        margin-top: 2px;
    }

    .color-pickr-button {
        margin: 0;
        width: 22px;
        height: 22px;
        flex: 0 0 auto;
        border-radius: 0;
        background-color: var(--sb-bg-secondary);
        border: 1px solid var(--sb-border);
        padding: 0;
        cursor: pointer;
        box-sizing: border-box;
    }

    .color-pickr-button:focus-visible,
    .color-pickr-button:focus {
        outline: 1px solid var(--sb-accent);
        outline-offset: 1px;
        border-color: var(--sb-accent);
    }
</style>
