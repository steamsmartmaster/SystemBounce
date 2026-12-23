<script lang="ts">
    import type {BindModifier} from "../../../../integration/types";
    import {os} from "../../clickgui_store";
    import {getPrintableKeyName} from "../../../../integration/rest";
    import {UNKNOWN_KEY} from "../../../../util/utils";

    export let boundKey: string | undefined;
    export let modifiers: Iterable<BindModifier> = [];
    export let literal: boolean = false;

    let printableKeyName: string | undefined;

    $: {
        if (!literal && boundKey !== undefined && boundKey !== UNKNOWN_KEY) {
            getPrintableKeyName(boundKey)
                .then(printableKey => {
                    printableKeyName = printableKey.localized;
                });
        } else {
            printableKeyName = boundKey === UNKNOWN_KEY ? undefined : boundKey;
        }
    }

    const getRenderString = (modifier: BindModifier) => {
        switch ($os) {
            case "windows":
                switch (modifier) {
                    case "Control":
                        return "Ctrl";
                    case "Super":
                        return "\u229e";
                    default:
                        return modifier;
                }
            case "mac":
                switch (modifier) {
                    case "Shift":
                        return "\u21e7";
                    case "Control":
                        return "^";
                    case "Alt":
                        return "\u2325";
                    case "Super":
                        return "\u2318";
                    default:
                        return modifier;
                }
            default:
                return modifier;
        }
    };
</script>

<span class="wrapper">
    {#if printableKeyName}
        {#each modifiers as modifier (modifier)}
            <span class="modifier">{getRenderString(modifier)}</span>
        {/each}
        <span class="boundKey">{printableKeyName}</span>
    {:else}
        <span class="dimmed">None</span>
    {/if}
</span>

<style lang="scss">

  .wrapper {
    column-gap: 2px;
    display: flex;
    align-items: center;
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
  }

  .dimmed {
    color: var(--sb-text-muted);
  }

  .modifier:after {
    content: "+";
    color: var(--sb-text-muted);
    opacity: 0.8;
    line-height: 1;
    font-family: var(--sb-font-mono);
    margin-left: 2px;
  }

  .boundKey {
    font-weight: 500;
    color: var(--sb-text);
  }
</style>
