<script lang="ts">
    import type {ListSetting, ModuleSetting} from "../../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../theme/theme_config";
    import {createEventDispatcher} from "svelte";
    import SettingButton from "../common/SettingButton.svelte";
    import RemovableItem from "../common/RemovableItem.svelte";

    export let setting: ModuleSetting;

    const cSetting = setting as ListSetting;

    const dispatch = createEventDispatcher();

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }

    function removeValueIndex(index: number) {
        cSetting.value.splice(index, 1);
        cSetting.value = cSetting.value;
        handleChange();
    }

    function addValueIndex() {
        cSetting.value = ["", ...cSetting.value];
        handleChange();
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <SettingButton value="Add value" on:click={addValueIndex} />
    {#if cSetting.value.length > 0}
        <div class="inputs">
            {#each cSetting.value as _, index}
                <RemovableItem on:remove={() => removeValueIndex(index)}>
                    <input type="text" class="value" spellcheck="false" placeholder={setting.name} bind:value={cSetting.value[index]}
                           on:input={handleChange}>
                </RemovableItem>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
  .setting {
    padding: 6px 0;
  }

  .inputs {
    display: flex;
    flex-direction: column;
    row-gap: 8px;
    margin-top: 6px;
  }

  .name {
    font-family: var(--sb-font-mono);
    font-weight: 400;
    color: var(--sb-text);
    font-size: calc(12px * var(--sb-font-scale));
    margin-bottom: 5px;
  }

  .setting > :global(.setting-button) {
    margin-top: 4px;
  }

  .value {
    width: 100%;
    background-color: var(--sb-bg-inset);
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    color: var(--sb-text);
    border: 1px solid var(--sb-border-subtle);
    padding: 6px;
    border-radius: 0;
    box-sizing: border-box;
    outline: none;

    &::placeholder {
      color: var(--sb-text-muted);
    }

    &:hover {
      border-color: var(--sb-border);
    }

    &:focus {
      border-color: var(--sb-accent);
      background-color: var(--sb-bg-secondary);
    }

    &::-webkit-scrollbar {
      background-color: transparent;
    }
  }
</style>
