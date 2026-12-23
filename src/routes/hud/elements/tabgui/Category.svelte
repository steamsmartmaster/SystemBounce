<script lang="ts">
    export let name: string;
    export let selected: boolean;

    $: iconPath = `img/hud/tabgui/${name.toLowerCase()}.svg`;
    $: iconUrl = `${location.origin}${location.pathname}/${iconPath}`;
</script>

<div class="category" class:selected>
    <span class="icon" aria-hidden="true">
        <span
            class="category-icon"
            style={`mask-image: url('${iconUrl}'); -webkit-mask-image: url('${iconUrl}');`}
        >
            <img class="category-icon-size" src={iconPath} alt="" />
        </span>
    </span>
    <span class="name">
        {name}
    </span>
</div>

<style lang="scss">

    .category {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 24px;
        padding: 4px 10px 4px 8px;
        background-color: transparent;
        color: var(--sb-comp-text, var(--sb-text));
        transition: background-color 100ms ease-out, color 100ms ease-out;

        &:not(:last-child) {
            border-bottom: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 24%, transparent);
        }

        &:hover {
            background-color: color-mix(in srgb, var(--sb-hud-bg-raised) 65%, transparent);
        }

        &.selected {
            background-color: color-mix(in srgb, var(--sb-comp-accent, var(--sb-accent)) 18%, transparent);
            box-shadow: inset 3px 0 0 var(--sb-comp-accent, var(--sb-accent));
        }
    }

    .icon {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        color: color-mix(in srgb, var(--sb-comp-text, var(--sb-text)) 60%, transparent);
        transition: color 100ms ease-out;
    }

    .category.selected .icon {
        color: var(--sb-comp-accent, var(--sb-accent));
    }

    .category-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background-color: currentColor;
        mask-position: center;
        mask-repeat: no-repeat;
        mask-size: contain;
        -webkit-mask-position: center;
        -webkit-mask-repeat: no-repeat;
        -webkit-mask-size: contain;
    }

    .category-icon-size {
        display: block;
        width: 14px;
        height: 14px;
        visibility: hidden;
    }

    .name {
        flex: 1;
        min-width: 0;
        font-family: var(--sb-font-display);
        font-size: calc(12px * var(--sb-font-scale));
        font-weight: 400;
        line-height: 1.1;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: inherit;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
</style>
