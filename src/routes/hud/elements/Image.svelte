<script lang="ts">
    import {getComponentFileUrl} from "../../../integration/rest";
    import {componentStyleAttr} from "../../../theme/component_style";

    export let componentId: string = "";
    export let settings: Record<string, any> = {};

    const maxVisualHeight = 70;

    $: overrideStyle = componentStyleAttr(settings, {});
    $: doubleBorder = Boolean(settings.doubleBorder);
    $: scale = resolveScale(settings.scale);
    $: maxHeight = `${maxVisualHeight / scale}vh`;
    $: opacity = resolveOpacity(settings.opacity);
    $: source = resolveSource(settings.source, componentId);

    function resolveSource(sourceSetting: any, id: string): string {
        if (sourceSetting?.active !== "File") {
            const value = sourceSetting?.value;

            return String(value?.uRL ?? value?.URL ?? value?.url ?? "").trim();
        }

        const file = sourceSetting?.value?.file ?? sourceSetting?.value?.File;

        return file ? getComponentFileUrl(id, file) : "";
    }

    function resolveScale(value: unknown): number {
        const parsed = Number(value);

        return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    }

    function resolveOpacity(value: unknown): number {
        if (value === undefined || value === null || value === "") {
            return 100;
        }

        const parsed = Number(value);

        return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 100;
    }
</script>

{#if source}
    <div class="frame" class:double-border={doubleBorder} style={overrideStyle}>
        {#key source}
            <img
                src={source}
                alt=""
                class="image"
                style:zoom={scale}
                style:max-height={maxHeight}
                style:opacity={opacity / 100}
            />
        {/key}
    </div>
{/if}

<style lang="scss">
    .frame {
        display: inline-block;
        width: fit-content;
        padding: 4px;
        line-height: 0;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 20%, transparent);
    }

    .frame.double-border {
        padding: 4px;
    }

    .image {
        display: block;
        height: auto;
        object-fit: contain;
    }
</style>
