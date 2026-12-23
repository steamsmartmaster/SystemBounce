<script lang="ts">
    import {fade, fly} from "svelte/transition";
    import {createEventDispatcher} from "svelte";
    import {portal} from "../../../../integration/util";
    import {escapeLayer} from "../../../../integration/escape";

    export let title: string;
    export let visible: boolean;

    const dispatch = createEventDispatcher();

    function handleClick() {
        dispatch("close");
        visible = false;
    }

    const layer = escapeLayer(handleClick);
    $: layer.setOpen(visible);
</script>

{#if visible}
    <div class="modal-wrapper" transition:fade|global={{duration: 140}} use:portal>
        <div class="modal" in:fly|global={{duration: 180, y: -20}} out:fade|global={{duration: 120}} role="dialog" aria-modal="true" aria-label={title}>
            <div class="titlebar">
                <div class="title">{title}</div>
                <div class="stripes" aria-hidden="true"></div>
                <button class="button-modal-close" on:click={handleClick} aria-label="Close" type="button">
                    <img src="img/menu/icon-close.svg" alt="close">
                </button>
            </div>

            <div class="content">
                <slot />
            </div>
        </div>
    </div>
{/if}

<style lang="scss">

  .modal-wrapper {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: var(--sb-overlay);
    z-index: 999;
  }

  .modal {
    background-color: var(--sb-bg-primary);
    color: var(--sb-text);
    min-width: 600px;
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    overflow: auto;
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    padding: 6px;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow:
      inset 0 0 0 2px var(--sb-bg-primary),
      inset 0 0 0 3px var(--sb-border-subtle),
      6px 6px 0 var(--sb-shadow);
  }

  .titlebar {
    display: flex;
    align-items: center;
    column-gap: 10px;
    min-height: calc(32px * var(--sb-font-scale, 1));
    padding: 5px 5px 5px 10px;
    background-color: var(--sb-titlebar-bg);
    color: var(--sb-titlebar-text);
    border-bottom: 1px solid var(--sb-border);
  }

  .title {
    font-family: var(--sb-font-display);
    font-size: calc(18px * var(--sb-font-scale, 1));
    line-height: 1.2;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .stripes {
    flex: 1;
    align-self: stretch;
    min-width: 24px;
    margin: 3px 0;
    background-image: repeating-linear-gradient(
      180deg,
      var(--sb-titlebar-stripe) 0,
      var(--sb-titlebar-stripe) 1px,
      transparent 1px,
      transparent 3px
    );
    opacity: 0.55;
  }

  .content {
    display: flex;
    flex-direction: column;
    row-gap: 16px;
    padding: 22px 24px 24px;
  }

  .button-modal-close {
    height: 22px;
    width: 22px;
    padding: 0;
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: var(--sb-accent);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 1px 1px 0 var(--sb-shadow);
    cursor: pointer;
    transition: background-color 120ms ease-out, transform 120ms ease-out;

    img {
      width: 12px;
      height: 12px;
      display: block;
    }

    &:hover {
      background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
    }

    &:active {
      transform: translate(1px, 1px);
      box-shadow: none;
    }
  }

  @media screen and (max-width: 1366px) {
    .modal {
      zoom: 0.8;
    }
  }

  @media screen and (max-width: 1200px) {
    .modal {
      zoom: 0.5;
    }
  }

  @media screen and (max-height: 1100px) {
    .modal {
      zoom: 0.8;
    }
  }

  @media screen and (max-height: 700px) {
    .modal {
      zoom: 0.5;
    }
  }

  @media screen and (max-height: 540px) {
    .modal {
      zoom: 0.4;
    }
  }
</style>
