<script lang="ts">
    import {onDestroy} from "svelte";
    import {componentStyleAttr} from "../../../../theme/component_style";

    export let settings: Record<string, any> = {};

    $: overrideStyle = componentStyleAttr(settings, {text: "textColor"});

    let left = -100;
    const ticker = setInterval(() => {
        left += 100;

        if (left > window.innerWidth + 100) {
            left = -100;
        }
    }, 500);

    onDestroy(() => clearInterval(ticker));
</script>

<div class="taco" style={overrideStyle}>
    <img src="img/hud/taco/taco.gif" alt="taco no load :(("
         class:transition={left < window.innerWidth + 100 && left > -100}
         style="transform: translateX({left}px)">
</div>

<style lang="scss">
    .taco {
        position: relative;
        height: 60px;
        width: 100vw;
        overflow: hidden;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        box-shadow: var(--sb-comp-inner, none);
        color: var(--sb-comp-text, var(--sb-text));

        /* 2px accent rule framing the ticker strip. */
        &::after {
            content: "";
            position: absolute;
            left: 0;
            right: 0;
            bottom: 0;
            height: 2px;
            background-color: var(--sb-comp-accent, var(--sb-accent));
            pointer-events: none;
        }

        img {
            position: absolute;
            top: 0;
            left: 0;
            height: 100%;
            image-rendering: pixelated;
            will-change: transform;

            &.transition {
                transition: transform 160ms ease-out;
            }
        }
    }
</style>
