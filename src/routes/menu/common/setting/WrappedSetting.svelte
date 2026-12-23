<script lang="ts">
    import type {BooleanSetting as TBooleanSetting, ModuleSetting,} from "../../../../integration/types";
    import {fade} from "svelte/transition";
    import SwitchSetting from "./SwitchSetting.svelte";
    import GenericSetting from "../../../clickgui/setting/common/GenericSetting.svelte";
    import {convertToSpacedString} from "../../../../theme/theme_config";
    import {escapeLayer} from "../../../../integration/escape";

    interface Props {
        value: NesterSetting,
        path: string
    }

    interface NesterSetting {
        name: string;
        valueType: string;
        value: ModuleSetting[];
    }

    const {value = $bindable(), path}: Props = $props();

    const enabledSetting = value.value[0] as TBooleanSetting;

    let expanded = $state(false);
    let wrappedSettingElement: HTMLElement;
    let headerElement: HTMLElement;

    function handleWrapperClick(e: MouseEvent) {
        if (!expanded) {
            expanded = true;
        } else {
            expanded = !headerElement.contains(e.target as Node);
        }
    }

    function handleWindowClick(e: MouseEvent) {
        if (!wrappedSettingElement) return;

        const node = e.target as HTMLElement;

        if (!wrappedSettingElement.contains(node)
            && !node.classList.contains("option")) { // Don't close when a select option is pressed
            expanded = false;
        }
    }

    const layer = escapeLayer(() => expanded = false);
    $effect(() => layer.setOpen(expanded));
</script>

<svelte:window on:click={handleWindowClick}/>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="wrapped-setting" class:expanded class:has-nested-settings={value.value.length > 0}
     onclick={handleWrapperClick} bind:this={wrappedSettingElement}>
    <div class="header" bind:this={headerElement}>
        {#if value.valueType === "TOGGLEABLE"}
            <SwitchSetting title={convertToSpacedString(value.name)} bind:value={enabledSetting.value}/>
        {:else if value.valueType === "CONFIGURABLE"}
            <span class="configurable-title">{convertToSpacedString(value.name)}</span>
        {:else }
            Unsupported value type {value.valueType}
        {/if}
        {#if value.value.length > 0}
            <img src="img/menu/icon-select-arrow.svg" alt="expand">
        {/if}
    </div>

    {#if expanded && value.value.length > 0}
        <div class="nested-settings" transition:fade|global={{ duration: 140 }}>
            {#each value.value as setting, i (setting.name)}
                <GenericSetting {path} bind:setting={value.value[i]} on:change/>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">

  .configurable-title {
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: calc(18px * var(--sb-font-scale, 1));
    font-weight: 500;
    line-height: 1.2;
  }

  .wrapped-setting {
    position: relative;
    min-width: 260px;

    &.has-nested-settings {
      cursor: pointer;

      .header {
        background-color: var(--sb-bg-secondary);
        border: 1px solid var(--sb-border);
        box-shadow: 2px 2px 0 var(--sb-shadow);
        padding: 9px 12px;
        display: flex;
        column-gap: 10px;
        align-items: center;
        justify-content: space-between;
        border-radius: 0;
        transition: background-color 120ms ease-out;

        &:hover {
          background-color: var(--sb-bg-raised);
        }

        img {
          width: 16px;
          height: 16px;
          padding: 2px;
          box-sizing: content-box;
          background-color: var(--sb-accent);
          border: 1px solid var(--sb-border);
        }
      }
    }
  }

  .nested-settings {
    position: absolute;
    z-index: 1000;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 4px 4px 0 var(--sb-shadow);
    background-color: var(--sb-bg-primary);
    padding: 12px;
    zoom: 1.4;
    width: 100%;
  }
</style>

