<script lang="ts">
    import {fly} from "svelte/transition";
    import {description, type TDescription} from "./clickgui_store";

    let data: TDescription | null = null;

    description.subscribe((v) => {
        data = v;
    });

    let element: HTMLElement | null = null;
    let left = 0;
    let anchor: "right" | "left" = "right";

    $: {
        if (data?.x !== undefined && element !== null) {
            anchor = data.anchor;
            if (data.anchor === "left") {
                left = data.x - element.clientWidth - 20;
            } else {
                left = data.x + 20;
            }
        }
    }
</script>

{#key data}
    {#if data !== null}
        <div transition:fly|global={{duration: 140, x: anchor === "right" ? -10 : 10}} class="description-wrapper"
             style="top: {data.y}px; left: {left}px;" bind:this={element}>
            <div class="description" class:right={anchor === "left"}>
                <div class="text">{data.description}</div>
            </div>
        </div>
    {/if}
{/key}

<style lang="scss">

  .description-wrapper {
    position: fixed;
    z-index: 999999999999;
    transform: translateY(-50%);
  }

  /* System 6 status line: hard square border, 3px accent marker facing the hovered row. */
  .description {
    position: relative;
    border: 1px solid var(--sb-border);
    border-left: 3px solid var(--sb-accent);
    border-radius: 0;
    background-color: var(--sb-bg-raised);
    box-shadow: 2px 2px 0 var(--sb-shadow);

    &.right {
      border-left: 1px solid var(--sb-border);
      border-right: 3px solid var(--sb-accent);
    }
  }

  .text {
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    line-height: 1.35;
    max-width: 340px;
    padding: 7px 10px;
    color: var(--sb-text);
  }
</style>
