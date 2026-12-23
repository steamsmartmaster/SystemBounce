<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let value: number;
    export let valueType: "int" | "float";

    let inputElement: HTMLElement;
    let inputValue = "";

    $: {
        if (document.activeElement !== inputElement) {
            inputValue = value.toString();
        }
    }

    const dispatch = createEventDispatcher<{
        change: { value: number }
    }>();

    function handleInput() {
        let parsed: number;
        if (valueType === "float") {
            parsed = parseFloat(inputValue);
        } else {
            parsed = parseInt(inputValue);
        }

        if (!isNaN(parsed)) {
            dispatch("change", {value: parsed});
        }
    }

    function handleKeyDown(e: KeyboardEvent) {
        if (e.key === "Enter") {
            e.preventDefault();
        }
    }
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<span contenteditable="true" class="value" bind:innerText={inputValue} on:input={handleInput} on:keydown={handleKeyDown} bind:this={inputElement}></span>

<style lang="scss">

  .value {
    font-family: var(--sb-font-mono);
    color: var(--sb-text);
    font-weight: 500;
    font-size: calc(12px * var(--sb-font-scale));
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border-subtle);
    border-radius: 0;
    min-width: 16px;
    padding: 1px 5px;
    display: inline-block;
    text-align: center;
    outline: none;
    box-sizing: border-box;

    &:hover {
      border-color: var(--sb-border);
    }

    &:focus {
      border-color: var(--sb-accent);
      background-color: var(--sb-bg-secondary);
      color: var(--sb-accent);
    }
  }
</style>