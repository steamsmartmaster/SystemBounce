<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import type {ModuleSetting, MultiChooseSetting,} from "../../../integration/types";
    import {fade} from "svelte/transition";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import ExpandArrow from "./common/ExpandArrow.svelte";
    import {setItem} from "../../../integration/persistent_storage";
    import {flip} from "svelte/animate";
    import {SortableList} from "@jhubbardsf/svelte-sortablejs";

    export let setting: ModuleSetting;
    export let path: string;

    const cSetting = setting as MultiChooseSetting;
    const thisPath = `${path}.${cSetting.name}`;

    let errorValue: string | null = null;
    let timeoutId: ReturnType<typeof setTimeout>;
    let sortableRenderKey = 0;

    $: choices = cSetting.isOrderSensitive
        ? [...cSetting.value, ...cSetting.choices.filter(choice => !cSetting.value.includes(choice))]
        : cSetting.choices;

    const dispatch = createEventDispatcher();

    function setValue(value: string[]) {
        cSetting.value = value;
        setting = {...cSetting};
        dispatch("change");
    }

    function handleChange(v: string) {
        if (cSetting.value.includes(v)) {
            const filtered = cSetting.value.filter(item => item !== v);

            if (filtered.length === 0 && !cSetting.canBeNone) {
                // Doesn't remove the element because in this case the value will be empty
                // And indicate the value
                errorValue = v
                clearTimeout(timeoutId);
                timeoutId = setTimeout(() => errorValue = null, 300);

                return;
            }

            setValue(filtered);
        } else {
            setValue([...cSetting.value, v]);
        }
    }

    function handleSort(e: { oldDraggableIndex: number, newDraggableIndex: number }) {
        const value = [...cSetting.value];
        value.splice(e.newDraggableIndex, 0, ...value.splice(e.oldDraggableIndex, 1));
        setValue(value);
        sortableRenderKey++;
    }

    let expanded = localStorage.getItem(thisPath) === "true";

    $: setItem(thisPath, expanded.toString());

    function toggleExpanded() {
        expanded = !expanded;
    }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="setting">
    <div class="head" class:expanded on:contextmenu|preventDefault={toggleExpanded}>
        <div class="title">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
        <div class="amount">{cSetting.value.length}/{cSetting.choices.length}</div>
        <ExpandArrow bind:expanded/>
    </div>

    {#if expanded}
        <div class="choices" class:ordered={cSetting.isOrderSensitive}
             in:fade|global={{duration: 140}} out:fade|global={{duration: 100}}>
            {#key sortableRenderKey}
                <SortableList class="sortable" disabled={!cSetting.isOrderSensitive} draggable=".active"
                              forceFallback={true} fallbackTolerance={3} animation={150} onUpdate={handleSort}>
                    {#each choices as choice (choice)}
                        <div
                                class="choice"
                                class:active={cSetting.value.includes(choice)}
                                class:error={errorValue === choice}
                                animate:flip={{duration: 160}}
                                on:click={() => {
                                    handleChange(choice)
                                }}
                        >
                            {$spaceSeperatedNames ? convertToSpacedString(choice) : choice}
                        </div>
                    {/each}
                </SortableList>
            {/key}
        </div>
    {/if}
</div>

<style lang="scss">

  .setting {
    padding: 6px 0;
    color: var(--sb-text);
  }

  .title {
    color: var(--sb-text);
    font-family: var(--sb-font-display);
    font-size: calc(10px * var(--sb-font-scale));
    font-weight: 400;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .choice {
    color: var(--sb-text-muted);
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    padding: 3px 6px;
    cursor: pointer;
    font-family: var(--sb-font-mono);
    font-size: calc(11px * var(--sb-font-scale));
    font-weight: 400;
    overflow-wrap: anywhere;

    &:hover {
      color: var(--sb-text);
      border-color: var(--sb-border);
      background-color: var(--sb-bg-raised);
    }

    &.error {
      background-color: var(--sb-bg-inset) !important;
      border-color: var(--sb-danger) !important;
      color: var(--sb-danger) !important;
    }

    &.active {
      background-color: var(--sb-accent-soft);
      border-color: var(--sb-accent);
      color: var(--sb-accent);
    }
  }

  .amount {
    letter-spacing: 0.04em;
    font-weight: 400;
    font-size: calc(11px * var(--sb-font-scale));
    font-family: var(--sb-font-mono);
    color: var(--sb-text-muted);
    margin-right: 2px;
  }

  .head {
    display: grid;
    grid-template-columns: 1fr max-content max-content;
    align-items: center;

    &.expanded {
      margin-bottom: 8px;
    }
  }

  .choices {
    border-left: 2px solid var(--sb-border);
    color: var(--sb-text);
    padding: 6px 8px;
    font-size: calc(12px * var(--sb-font-scale));

    :global(.sortable) {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    &.ordered .choice.active {
      cursor: grab;
    }
  }
</style>
