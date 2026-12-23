<script lang="ts">
    import type {BindAction} from "../../../../integration/types";
    import {fly} from "svelte/transition";
    import {cubicOut} from 'svelte/easing';

    export let choices: BindAction[];
    export let chosen: typeof choices[number];
    export let onchange: () => any;

    let jiggle = 0;

    /**
     * Switch item among {@link choices}.
     */
    function switchAction() {
        const currentIndex = choices.indexOf(chosen);
        if (currentIndex === -1) {
            throw new Error("Unexpected action: " + chosen);
        }

        const nextIndex = (currentIndex + 1) % choices.length;
        chosen = choices[nextIndex];

        triggerArrowAnimation();
        onchange();
    }

    function triggerArrowAnimation() {
        jiggle++;
    }
</script>

<!-- svelte-ignore a11y_consider_explicit_label -->
<button on:click|stopPropagation={switchAction}>
    <span class="chosen-holder">
        {#key chosen}
            <span
                    class="chosen"
                    in:fly={{ x: 5, duration: 100, delay: 60, easing: cubicOut }}
                    out:fly={{ x: -5, duration: 100, easing: cubicOut }}
            >{chosen}</span>
        {/key}
    </span>

    {#key jiggle}
        <span class="arrow arrow-right"></span>
    {/key}
</button>

<style lang="scss">
  @use "../../icon-settings-expand" as *;

  @keyframes jiggle {
    0% {
      transform: translateX(0);
    }
    50% {
      transform: translateX(2px);
    }
    100% {
      transform: translateX(0);
    }
  }

  .arrow {
    width: 10px;
    animation: jiggle 160ms ease-out;

    &.arrow-right::after {
      @include icon-settings-expand($size: 9px, $right: auto);
      color: var(--sb-text-muted);
    }
  }

  .chosen-holder {
    display: grid;

    .chosen {
      font-family: var(--sb-font-mono);
      font-weight: 400;
      color: var(--sb-accent);
      font-size: calc(10px * var(--sb-font-scale));
      text-transform: uppercase;
      letter-spacing: 0.04em;
      text-overflow: ellipsis;
      white-space: nowrap;
      grid-column: 1/1;
      grid-row: 1/1;
    }
  }

  button {
    all: unset;
    background-color: var(--sb-bg-secondary);
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    padding: 1px 4px;
    cursor: pointer;
    display: flex;
    gap: 2px;
    align-items: center;
    position: relative;

    &:hover {
      border-color: var(--sb-accent);
      background-color: var(--sb-bg-raised);
    }
  }
</style>
