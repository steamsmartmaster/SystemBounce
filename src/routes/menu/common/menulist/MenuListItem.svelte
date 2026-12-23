<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import RippleLoader from "../RippleLoader.svelte";

    export let image: string;
    export let imageText: string | null = null;
    export let imageTextBackgroundColor: string | null = null;
    export let title: string;
    export let favorite = false;
    export let dimmed = false;

    const dispatch = createEventDispatcher();

    let previewImageLoaded = false;
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="menu-list-item" class:dimmed on:dblclick={() => dispatch("dblclick")}>
    <div class="image">
        {#if !previewImageLoaded}
            <div class="loader">
                <RippleLoader />
            </div>
        {/if}
        <img class="preview" on:load={() => previewImageLoaded = true} src={image} alt="preview">
        <span class="text" class:visible={imageText !== null && imageTextBackgroundColor !== null}
              style="background-color: {imageTextBackgroundColor};">{imageText}</span>
        {#if favorite}
            <img class="favorite-mark" src="img/menu/icon-favorite-mark.svg" alt="fav">
        {/if}
    </div>
    <div class="title">
        <span class="text">{title}</span>
        <slot name="tag"/>
    </div>
    <div class="subtitle">
        <slot name="subtitle"/>
    </div>
    <div class="buttons">
        <div class="active">
            <slot name="active-visible"/>
        </div>

        <slot name="always-visible"/>
    </div>
</div>

<style lang="scss">

  .menu-list-item {
    display: grid;
    grid-template-areas:
        "a b c"
        "a d c";
    grid-template-columns: max-content minmax(0, 1fr) max-content;
    background-color: var(--sb-bg-primary);
    border: 1px solid var(--sb-border-subtle);
    padding: 12px 16px;
    column-gap: 14px;
    border-radius: 0;
    transition: background-color 120ms ease-out, border-color 120ms ease-out;
    align-items: center;
    cursor: grab;
    flex: 0 0 auto;

    &:hover {
      background-color: var(--sb-bg-raised);
      border-color: var(--sb-border);
      box-shadow: inset 3px 0 0 var(--sb-accent), 2px 2px 0 var(--sb-shadow);

      .subtitle {
        color: var(--sb-text);
      }

      .buttons .active {
        opacity: 1;
      }
    }

    &.dimmed .preview {
      filter: grayscale(100%);
      opacity: 0.55;
    }
  }

  .image {
    grid-area: a;
    position: relative;

    .loader {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      --size: 48px;
    }

    .preview {
      height: 64px;
      width: 64px;
      border: 1px solid var(--sb-border);
      background-color: var(--sb-bg-inset);
      border-radius: 0;
      image-rendering: pixelated;
      display: block;
    }

    .favorite-mark {
      position: absolute;
      top: -6px;
      right: -6px;
      width: 20px;
      height: 20px;
    }

    .text {
      position: absolute;
      bottom: -4px;
      right: -4px;
      display: none;
      color: var(--sb-text-inverse);
      font-family: var(--sb-font-mono);
      font-size: 11px;
      line-height: 1;
      padding: 2px 4px;
      border: 1px solid var(--sb-border);
      border-radius: 0;

      &.visible {
        display: block;
      }
    }
  }

  .title {
    grid-area: b;
    align-self: flex-end;
    display: flex;
    align-items: center;
    min-width: 0;

    .text {
      font-family: var(--sb-font-display);
      font-size: calc(20px * var(--sb-font-scale));
      line-height: 1.15;
      color: var(--sb-text);
      letter-spacing: 0.02em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .subtitle {
    grid-area: d;
    font-size: calc(15px * var(--sb-font-scale));
    color: var(--sb-text-muted);
    transition: color 120ms ease-out;
    align-self: flex-start;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    :global(pre) {
      font-family: var(--sb-font-mono);
      font-size: calc(14px * var(--sb-font-scale));
      margin: 0;
    }
  }

  .buttons {
    grid-area: c;
    display: flex;
    align-items: center;

    .active {
      margin-right: 10px;
      opacity: 0;
      transition: opacity 120ms ease-out;
    }
  }
</style>
