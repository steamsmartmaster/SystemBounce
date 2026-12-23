<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import type {ModuleSetting, TextSetting,} from "../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";

    export let setting: ModuleSetting;

    const cSetting = setting as TextSetting;

    const dispatch = createEventDispatcher();

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <input type="text" class="value" spellcheck="false"
           placeholder={$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}
           bind:value={cSetting.value}
           on:input={handleChange}
    >
</div>

<style lang="scss">

  .setting {
    padding: 7px 0px;
  }

  .name {
    font-family: var(--sb-font-mono);
    font-weight: 400;
    color: var(--sb-text);
    font-size: calc(12px * var(--sb-font-scale));
    margin-bottom: 5px;
  }

  .value {
    width: 100%;
    background-color: var(--sb-bg-inset);
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    color: var(--sb-text);
    border: 1px solid var(--sb-border-subtle);
    padding: 5px 6px;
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
