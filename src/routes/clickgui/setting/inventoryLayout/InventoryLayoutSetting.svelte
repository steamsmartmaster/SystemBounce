<script lang="ts">
    import type {InventoryLayoutSetting, ModuleSetting, NamedItem, LayoutSlot} from "../../../../integration/types";
    import {createEventDispatcher, onMount} from "svelte";
    import {fade} from "svelte/transition";
    import {setItem} from "../../../../integration/persistent_storage";
    import {getRegistryItems, itemTextureUrl} from "../../../../integration/rest";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../theme/theme_config";
    import ExpandArrow from "../common/ExpandArrow.svelte";
    import SettingButton from "../common/SettingButton.svelte";
    import Switch from "../common/Switch.svelte";
    import Hotbar from "./Hotbar.svelte";
    import SearchableList from "../list/SearchableList.svelte";
    import Limit from "./Limit.svelte";

    export let setting: ModuleSetting;
    export let path: string;

    const cSetting = setting as InventoryLayoutSetting;
    const limitsPath = `${path}.${cSetting.name}.Limits`;

    const dispatch = createEventDispatcher();

    let items: NamedItem[] = [];
    let selected: number | null = null;
    let limitsExpanded = localStorage.getItem(limitsPath) === "true";

    $: setItem(limitsPath, limitsExpanded.toString());
    $: groups = cSetting.groups.map(group => ({
        value: group.value,
        name: $spaceSeperatedNames ? convertToSpacedString(group.name) : group.name,
        icon: itemTextureUrl(group.icon),
        group: true,
    }));
    $: choices = [...groups, ...items];

    onMount(async () => {
        items = Object.entries(await getRegistryItems("item"))
            .map(([value, {name, icon}]) => ({value, name, icon}))
            .sort((a, b) => a.value.localeCompare(b.value));
    });

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }

    function setSlot(index: number, slot: LayoutSlot) {
        cSetting.value.hotbar[index] = slot;
        handleChange();
    }

    function addLimit() {
        cSetting.value.limits = [...cSetting.value.limits, {count: 64, items: []}];
        handleChange();
    }

    function removeLimit(index: number) {
        cSetting.value.limits = cSetting.value.limits.filter((_, i) => i !== index);
        handleChange();
    }
</script>

<div class="setting">
    <div class="head expanded">
        <div class="title">Hotbar</div>
    </div>

    <Hotbar slots={cSetting.value.hotbar} {groups} bind:selected/>

    {#if selected !== null}
        {@const index = selected}
        {@const slot = cSetting.value.hotbar[index]}
        <div class="nested-settings slot" in:fade={{duration: 140}}
             out:fade={{duration: 100}}>
            <div class="head expanded">
                <div class="name">{index === 0 ? "Offhand" : `Slot ${index}`}</div>
                <Switch name="Ignore" value={slot.ignored}
                        on:change={() => setSlot(index, {...slot, ignored: !slot.ignored})}/>
            </div>

            {#if !slot.ignored}
                {#key index}
                    <SearchableList items={choices} selected={slot.items} sortable
                                    on:change={e => setSlot(index, {...slot, items: e.detail})}/>
                {/key}
            {/if}
        </div>
    {/if}
</div>

<div class="setting">
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div class="head" class:expanded={limitsExpanded}
         on:contextmenu|preventDefault={() => limitsExpanded = !limitsExpanded}>
        <div class="title">Limits</div>
        <ExpandArrow bind:expanded={limitsExpanded}/>
    </div>

    {#if limitsExpanded}
        <div class="nested-settings">
            {#each cSetting.value.limits as limit, index (limit)}
                <Limit bind:limit {choices} on:change={handleChange} on:remove={() => removeLimit(index)}/>
            {/each}

            <SettingButton value="Add limit" on:click={addLimit}/>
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
      margin-bottom: 8px;
      padding-bottom: 4px;
      border-bottom: 1px solid var(--sb-border-subtle);

      .title {
        color: var(--sb-accent);
      }
    }
  }

  .title {
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: 10px;
    font-weight: 400;
    line-height: 1.4;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .name {
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: 12px;
    font-weight: 500;
  }

  .nested-settings {
    border-left: 2px solid var(--sb-border);
    padding-left: 8px;
  }

  .slot {
    margin-top: 8px;
  }
</style>
