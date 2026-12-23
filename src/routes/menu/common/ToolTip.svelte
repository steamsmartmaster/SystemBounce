<script lang="ts">
    import {fly} from "svelte/transition";
    import {onMount, tick} from "svelte";
    import {portal} from "../../../integration/util";
    import {location} from "svelte-spa-router";
    import {routeChangeStart} from "../../../integration/router";

    export let text: string;
    export let color = "var(--sb-bg-raised)";

    let element: HTMLElement;
    let shown = false;
    let x = 0;
    let y = 0;

    function updatePosition() {
        const parent = element.parentElement;
        if (!parent) return;

        const bounding = parent.getBoundingClientRect();

        x = bounding.left + bounding.width / 2;
        y = bounding.top;
    }

    async function show() {
        updatePosition();
        shown = true;
        await tick();
        updatePosition();
    }

    function hide() {
        shown = false;
    }

    onMount(() => {
        const unsubscribeRouteChangeStart = routeChangeStart.subscribe(hide);
        const unsubscribeLocation = location.subscribe(hide);
        const parent = element.parentElement;
        if (!parent) {
            return () => {
                unsubscribeRouteChangeStart();
                unsubscribeLocation();
            };
        }

        parent.addEventListener("mouseenter", show);
        parent.addEventListener("mouseleave", hide);

        return () => {
            unsubscribeRouteChangeStart();
            unsubscribeLocation();
            parent.removeEventListener("mouseenter", show);
            parent.removeEventListener("mouseleave", hide);
        };
    });
</script>

<div bind:this={element}>
    {#if shown}
        <div transition:fly={{ y: -8, duration: 140 }} class="tooltip"
             style="background-color: {color}; left: {x}px; top: {y}px;" use:portal>{text}</div>
    {/if}
</div>

<style lang="scss">

  .tooltip {
    color: var(--sb-text);
    background-color: var(--sb-bg-raised);
    border: 1px solid var(--sb-border);
    box-shadow: 2px 2px 0 var(--sb-shadow);
    padding: 5px 8px;
    border-radius: 0;
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale, 1));
    font-weight: 500;
    line-height: 1.25;
    position: fixed;
    white-space: nowrap;
    transform: translate(-50%, calc(-100% - 10px));
    z-index: 9999;

    &::after {
      content: "";
      display: block;
      height: 7px;
      width: 7px;
      background-color: inherit;
      border-right: 1px solid var(--sb-border);
      border-bottom: 1px solid var(--sb-border);
      position: absolute;
      left: 50%;
      top: 100%;
      transform: translate(-50%, -4px) rotate(45deg);
    }
  }
</style>
