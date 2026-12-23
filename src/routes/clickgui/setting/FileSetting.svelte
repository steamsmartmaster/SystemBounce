<script lang="ts">
    import type {FileSetting, ModuleSetting} from "../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import {browsePath, openFileDialog} from "../../../integration/rest";
    import {createEventDispatcher} from "svelte";

    export let setting: ModuleSetting;

    const cSetting = setting as FileSetting;

    let selecting = false;

    const dispatch = createEventDispatcher();

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }

    async function selectFile() {
        if (selecting) {
            return;
        }

        selecting = true;

        let file = await openFileDialog({
            mode: cSetting.dialogMode,
            supportedExtensions: cSetting.supportedExtensions
        });

        selecting = false;
        if (file.file !== undefined) {
            cSetting.value = file.file;
            handleChange();
        }
    }

    function resetFile() {
        cSetting.value = '';
        handleChange();
    }
</script>

<div class="setting">
    <div class="name">{spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>

    <div class="body">
        <button class="button-select" on:click={selectFile}>{cSetting.value === "" ? "<empty>" : cSetting.value}</button>

        {#if cSetting.value !== ""}
            <button class="button-action" on:click={resetFile}>
                <img class="icon" src="img/clickgui/icon-reset.svg" alt="reset-file" title="Reset" />
            </button>

            <button class="button-action" on:click={() => browsePath(cSetting.value)}>
                <img class="icon" src="img/clickgui/icon-open-file.svg" alt="open-file" title="Open" />
            </button>
        {/if}
    </div>
</div>

<style lang="scss">

  .setting {
    padding: 6px 0;
  }

  .name {
    font-family: var(--sb-font-mono);
    font-weight: 400;
    color: var(--sb-text);
    font-size: calc(12px * var(--sb-font-scale));
    margin-bottom: 5px;
  }

  .body {
    display: flex;
    column-gap: 5px;
    align-items: stretch;
  }

  .button-action {
    cursor: pointer;
    background-color: var(--sb-bg-secondary);
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    align-items: center;
    display: flex;
    padding: 0 5px;

    &:hover {
      border-color: var(--sb-accent);
      background-color: var(--sb-bg-raised);
    }

    .icon {
      height: 16px;
    }
  }

  .button-select {
    cursor: pointer;
    width: 100%;
    background-color: var(--sb-bg-inset);
    font-family: var(--sb-font-mono);
    font-size: calc(12px * var(--sb-font-scale));
    color: var(--sb-text);
    border: 1px solid var(--sb-border-subtle);
    padding: 6px;
    border-radius: 0;
    text-align: left;

    &:hover {
      border-color: var(--sb-border);
    }

    &:focus-visible {
      outline: 1px solid var(--sb-accent);
      outline-offset: 1px;
      border-color: var(--sb-accent);
    }

    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    direction: rtl;
  }
</style>
