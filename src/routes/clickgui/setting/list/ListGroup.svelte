<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import {SortableList} from "@jhubbardsf/svelte-sortablejs";
    import type {NamedItem} from "../../../../integration/types";
    import ExpandArrow from "../common/ExpandArrow.svelte";
    import Swatch from "../common/Swatch.svelte";
    import ListItem from "./ListItem.svelte";

    export let group: NamedItem;
    export let selected: string[];
    export let sortable: boolean;
    export let expanded: boolean;

    const dispatch = createEventDispatcher<{
        expand: void,
        toggle: { values: string[], enabled: boolean },
        sort: string[],
    }>();

    let sortableRenderKey = 0;
    let hovered: NamedItem | undefined;

    $: members = group.members ?? [];
    $: ticked = group.declared && selected.includes(group.value)
        ? members
        : selected.flatMap(value => members.find(member => member.value === value) ?? []);
    $: complete = ticked.length === members.length;

    function handleSort(e: { oldDraggableIndex: number, newDraggableIndex: number }) {
        const sorted = ticked.map(member => member.value);
        sorted.splice(e.newDraggableIndex, 0, ...sorted.splice(e.oldDraggableIndex, 1));
        sortableRenderKey++;
        dispatch("sort", sorted);
    }
</script>

<div class="group">
    <ListItem value={group.value} name={group.name} icon={group.icon} grayscale enabled={false}
              showEnabledState={false} on:toggle={() => dispatch("expand")}>
        <span class="detail">{(expanded && hovered?.name) || `${ticked.length}/${members.length}`}</span>
        <ExpandArrow {expanded}/>
        <button class="tick" class:partial={ticked.length > 0 && !complete}
                on:click|stopPropagation={() => dispatch("toggle", {
                    values: members.map(member => member.value),
                    enabled: !complete,
                })}>
            {#if ticked.length > 0}
                <img src="img/clickgui/icon-tick-checked.svg" alt="enabled">
            {:else}
                <img src="img/clickgui/icon-tick.svg" alt="disabled">
            {/if}
        </button>
    </ListItem>

    {#if expanded}
        {#key sortableRenderKey}
            <SortableList class="list-group-members" disabled={!sortable} draggable=".selected" forceFallback={true}
                          fallbackOnBody={true} fallbackTolerance={3} animation={150} onUpdate={handleSort}>
                {#each [...ticked, ...members.filter(member => !ticked.includes(member))] as member (member.value)}
                    {@const enabled = ticked.includes(member)}
                    <Swatch name={member.name} icon={member.icon} selected={enabled} dimmed={!enabled}
                            on:mouseenter={() => hovered = member} on:mouseleave={() => hovered = undefined}
                            on:click={() => dispatch("toggle", {values: [member.value], enabled: !enabled})}/>
                {/each}
            </SortableList>
        {/key}
    {/if}
</div>

<style lang="scss">
  .group {
    min-width: 0;
  }

  .detail {
    font-family: var(--sb-font-mono);
    font-size: calc(10px * var(--sb-font-scale));
    color: var(--sb-text-muted);
    white-space: nowrap;
  }

  .tick {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    width: 20px;
    height: 20px;
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    background-color: var(--sb-bg-inset);
    cursor: pointer;
    box-sizing: border-box;

    &:hover {
      border-color: var(--sb-accent);
      background-color: var(--sb-bg-raised);
    }

    &.partial {
      opacity: 0.5;
    }
  }

  .group :global(.list-group-members) {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin: 0 5px 4px 2px;
    padding: 4px 0 4px 7px;
    border-left: 2px solid var(--sb-border);
  }
</style>
