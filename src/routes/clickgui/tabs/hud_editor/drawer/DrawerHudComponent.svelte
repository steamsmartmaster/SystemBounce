<script lang="ts">

    import type {HudComponentCatalogEntry} from "../../../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../../theme/theme_config";

    interface Props {
        component: HudComponentCatalogEntry,
        onselect: (component: HudComponentCatalogEntry) => void
    }

    const {component, onselect}: Props = $props();
</script>

<button
        type="button"
        class="drawer-hud-component"
        disabled={!component.canAdd}
        onclick={() => onselect(component)}
>
    <span class="name">{$spaceSeperatedNames ? convertToSpacedString(component.name) : component.name}</span>
    <span class="description">{component.description}</span>
</button>

<style lang="scss">
  /* Square catalog row: 1px hard border, raised hover, accent focus. */
  .drawer-hud-component {
    all: unset;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 100%;
    padding: 6px 8px;
    background-color: var(--sb-bg-primary);
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    cursor: pointer;
    transition: background-color 100ms ease-out, border-color 100ms ease-out;

    &:disabled {
      opacity: 0.45;
      cursor: default;
    }

    &:not(:disabled):hover {
      background-color: var(--sb-bg-raised);
      border-color: var(--sb-accent);
    }

    &:not(:disabled):focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 2px;
    }
  }

  .name {
    display: block;
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 400;
    line-height: 14px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .description {
    display: block;
    color: var(--sb-text-muted);
    font-family: var(--sb-font-mono);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 400;
    line-height: 15px;
  }
</style>
