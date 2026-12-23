<script lang="ts">
    import {createEventDispatcher, tick} from "svelte";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../theme/theme_config";
    import {escapeLayer} from "../../../../integration/escape";

    export let name: string | null;
    export let options: string[];
    export let value: string;

    const dispatch = createEventDispatcher();

    let expanded = false;
    let dropdownHead: HTMLElement;
    let optionsStyle = "";

    function portal(node: HTMLElement) {
        document.body.appendChild(node);

        return {
            destroy: () => node.remove()
        };
    }

    function windowClickHide(e: MouseEvent) {
        if (!dropdownHead.contains(e.target as Node)) {
            expanded = false;
        }
    }

    function updateValue(v: string) {
        value = v;
        expanded = false;
        dispatch("change");
    }

    async function toggleExpanded() {
        expanded = !expanded;
        if (!expanded) {
            return;
        }

        await tick();
        updateOptionsPosition();
    }

    function updateOptionsPosition() {
        if (!expanded) {
            return;
        }

        const bounds = dropdownHead.getBoundingClientRect();
        const scale = bounds.width / dropdownHead.offsetWidth;
        optionsStyle = [
            `left: ${bounds.left}px`,
            `top: ${bounds.bottom}px`,
            `width: ${dropdownHead.offsetWidth}px`,
            `--dropdown-scale: ${scale}`
        ].join(";");
    }

    function closeDropdown() {
        expanded = false;
    }

    const layer = escapeLayer(closeDropdown);
    $: layer.setOpen(expanded);
</script>

<svelte:window
        on:click={windowClickHide}
        on:resize={updateOptionsPosition}
        on:scroll|capture={closeDropdown}
/>
<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="dropdown" class:expanded>
    <div class="head" bind:this={dropdownHead} on:click={toggleExpanded}>
        {#if name !== null}
            <span class="text">{$spaceSeperatedNames ? convertToSpacedString(name) : name}
                &bull; {$spaceSeperatedNames ? convertToSpacedString(value) : value}</span>
        {:else}
            <span class="text">{$spaceSeperatedNames ? convertToSpacedString(value) : value}</span>
        {/if}
    </div>

    {#if expanded}
        <div class="options" style={optionsStyle} use:portal>
            {#each options as o (o)}
                <div
                        class="option"
                        class:active={o === value}
                        on:click={() => updateValue(o)}
                >
                    {$spaceSeperatedNames ? convertToSpacedString(o) : o}
                </div>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
  @use "../../icon-settings-expand" as *;

  .dropdown {
    position: relative;
    min-width: 0;

    &.expanded {
      .text::after {
        transform: translateY(calc(-50% - 1px)) rotate(0);
        opacity: 1;
      }

      .head {
        border-color: var(--sb-accent);
        background-color: var(--sb-bg-secondary);
      }
    }
  }

  .head {
    background-color: var(--sb-bg-inset);
    padding: 6px 26px 6px 8px;
    cursor: pointer;
    display: flex;
    align-items: center;
    position: relative;
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;

    &:hover {
      border-color: var(--sb-border);
      background-color: var(--sb-bg-raised);
    }

    .text {
      font-family: var(--sb-font-mono);
      font-weight: 400;
      color: var(--sb-text);
      font-size: calc(12px * var(--sb-font-scale));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-right: 4px;
    }

    .text::after {
      @include icon-settings-expand($size: 9px, $right: 9px);
    }
  }

  .options {
    --dropdown-scale: 1;

    padding: 3px;
    background-color: var(--sb-bg-primary);
    border: 1px solid var(--sb-border);
    border-top: none;
    border-radius: 0;
    z-index: 999999;
    position: fixed;
    box-sizing: border-box;
    box-shadow: 3px 3px 0 var(--sb-shadow);
    transform: scale(var(--dropdown-scale));
    transform-origin: top left;

    .option {
      color: var(--sb-text);
      font-family: var(--sb-font-mono);
      font-weight: 400;
      font-size: calc(12px * var(--sb-font-scale));
      padding: 5px 8px;
      cursor: pointer;
      text-align: left;
      border: 1px solid transparent;
      border-left: 2px solid transparent;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &:hover {
        color: var(--sb-text);
        background-color: var(--sb-bg-raised);
        border-color: var(--sb-border-subtle);
      }

      &.active {
        color: var(--sb-accent);
        background-color: var(--sb-accent-soft);
        border-left-color: var(--sb-accent);
      }
    }
  }
</style>
