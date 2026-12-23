<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import {fade} from "svelte/transition";
    import type {ListSetting, ModuleSetting, NamedItem} from "../../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../theme/theme_config";
    import ExpandArrow from "../common/ExpandArrow.svelte";
    import {setItem} from "../../../../integration/persistent_storage";
    import SearchableList from "./SearchableList.svelte";

    export let setting: ModuleSetting;
    export let path: string;
    export let items: NamedItem[];
    export let sortable = false;

    const cSetting = setting as ListSetting;
    const thisPath = `${path}.${cSetting.name}`;

    const dispatch = createEventDispatcher();
    let expanded = localStorage.getItem(thisPath) === "true";

    $: setItem(thisPath, expanded.toString());

    function handleChange(e: CustomEvent<string[]>) {
        cSetting.value = e.detail;
        setting = {...cSetting};
        dispatch("change");
    }
</script>

<div class="setting">
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div class="head" class:expanded on:contextmenu|preventDefault={() => expanded = !expanded}>
        <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
        <ExpandArrow bind:expanded/>
    </div>
    {#if expanded}
        <div in:fade|global={{duration: 140}} out:fade|global={{duration: 100}}>
            <SearchableList {items} selected={cSetting.value} {sortable} on:change={handleChange}/>
        </div>
    {/if}
</div>

<style lang="scss">

  .setting {
    padding: 6px 0;
  }

  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;

    &.expanded {
      margin-bottom: 6px;
      padding-bottom: 4px;
      border-bottom: 1px solid var(--sb-border-subtle);

      .name {
        color: var(--sb-accent);
      }
    }

    .name {
      color: var(--sb-text-muted);
      font-family: var(--sb-font-display);
      font-size: calc(10px * var(--sb-font-scale));
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 400;
    }
  }
</style>
