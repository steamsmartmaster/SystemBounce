<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import type {BooleanSetting as TBooleanSetting, ModuleSetting, TogglableSetting,} from "../../../integration/types";
    import ExpandArrow from "./common/ExpandArrow.svelte";
    import GenericSetting from "./common/GenericSetting.svelte";
    import Switch from "./common/Switch.svelte";
    import {setItem} from "../../../integration/persistent_storage";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";

    export let setting: ModuleSetting;
    export let path: string;
    /** Show nested settings expanded on first render (used by the HUD editor popover). */
    export let initiallyExpanded = false;

    const cSetting = setting as TogglableSetting;
    const thisPath = `${path}.${cSetting.name}`;

    const dispatch = createEventDispatcher();

    const enabledSetting = cSetting.value[0] as TBooleanSetting;

    let nestedSettings = cSetting.value.slice(1);

    const storedExpanded = localStorage.getItem(thisPath);
    let expanded = storedExpanded !== null ? storedExpanded === "true" : initiallyExpanded;

    $: setItem(thisPath, expanded.toString());

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }

    function disable() {
        enabledSetting.value = false;
        handleChange();
    }

    function toggleExpanded() {
        if (nestedSettings.length === 0) return;
        expanded = !expanded;
    }
</script>

<div class="setting">
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div
            class="head"
            class:expand={nestedSettings.length > 0}
            class:expanded={expanded && nestedSettings.length > 0}
            on:contextmenu|preventDefault={toggleExpanded}
    >
        <slot
                name="control"
                {disable}
                label={$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}
        >
            <Switch
                    name={$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}
                    bind:value={enabledSetting.value}
                    on:change={handleChange}
            />
        </slot>

        {#if nestedSettings.length > 0}
            <ExpandArrow bind:expanded/>
        {/if}
    </div>

    {#if expanded}
        <div class="nested-settings">
            {#each nestedSettings as setting (setting.name)}
                <GenericSetting path={thisPath} bind:setting on:change={handleChange}/>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">

  .setting {
    padding: 6px 0px;
  }

    .head {
      min-height: 14px;

      &.expand {
        display: grid;
        grid-template-columns: 1fr max-content;
        align-items: center;
      }

    &.expanded {
      margin-bottom: 8px;
    }
  }

  .nested-settings {
    border-left: 2px solid var(--sb-border);
    padding-left: 8px;
  }
</style>
