<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import ToolTip from "../../common/ToolTip.svelte";
    import TitleButtonIcon from "./TitleButtonIcon.svelte";

    export let title: string;
    export let icon: string;
    export let parentHovered: boolean;

    const dispatch = createEventDispatcher();
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<!-- svelte-ignore a11y-click-events-have-key-events -->
<div class="child-button" on:click|stopPropagation={() => dispatch("click")} class:parent-hovered={parentHovered}>
    <ToolTip color="var(--sb-bg-raised)" text="Join Realms server" />

    <div class="icon">
        <TitleButtonIcon {icon} />
    </div>

    <div class="title">{title}</div>
</div>

<style lang="scss">

    .child-button {
      position: relative;
      display: flex;
      align-items: center;
      border: 1px solid var(--sb-border);
      border-radius: 0;
      box-shadow: 2px 2px 0 var(--sb-shadow);
      background-color: var(--sb-bg-raised);
      color: var(--sb-accent);
      transition: background-color 120ms ease-out, color 120ms ease-out, border-color 120ms ease-out;
      padding: 9px 14px;

      &:hover {
        background-color: var(--sb-bg-primary);
      }

      &.parent-hovered {
        background-color: var(--sb-bg-primary);
        color: var(--sb-accent);

        .icon {
          color: var(--sb-accent);
        }

        .title {
          color: var(--sb-text);
        }
      }
    }

    .title {
      color: var(--sb-text);
      font-family: var(--sb-font-display);
      font-size: calc(18px * var(--sb-font-scale));
      letter-spacing: 0.03em;
      transition: color 120ms ease-out;
      margin-left: 8px;
      line-height: 1.2;
    }

    .icon { /* necessary because svelte's transition system sucks */
      color: var(--sb-accent);
      width: 24px;
      height: 24px;
      transition: color 120ms ease-out;
      display: flex;
      align-items: center;
      justify-content: center;

      :global(.title-button-icon) {
        width: 24px;
        height: 24px;
      }
    }
</style>
