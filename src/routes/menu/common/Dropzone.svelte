<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import CircleLoader from "./CircleLoader.svelte";

    export let label: string;
    export let selectedName = "";
    export let loading = false;
    export let loadingLabel = "Loading...";
    export let error = "";

    let dragging = false;

    const dispatch = createEventDispatcher<{
        click: void;
        drop: File[];
    }>();

    function handleDragLeave(e: DragEvent) {
        if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) {
            dragging = false;
        }
    }

    function handleDrop(e: DragEvent) {
        dragging = false;
        const files = Array.from(e.dataTransfer?.files ?? []);
        if (files.length > 0 && !loading) {
            dispatch("drop", files);
        }
    }

    function handleClick() {
        if (!loading) {
            dispatch("click");
        }
    }
</script>

<button
    type="button"
    class="dropzone"
    class:dragging
    class:error
    aria-disabled={loading}
    on:dragover|preventDefault={() => dragging = !loading}
    on:dragleave={handleDragLeave}
    on:drop|preventDefault={handleDrop}
    on:click={handleClick}
>
    {#if loading}
        <CircleLoader/>
    {/if}
    <img class="icon" src="img/menu/icon-plus-circle.svg" alt="" width="28" height="28">
    <span class="title">
        {selectedName || label}
    </span>
    <span class="subtitle">
        {loading ? loadingLabel : error || "or click to browse"}
    </span>
</button>

<style lang="scss">
  .dropzone {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 100%;
    padding: 20px 24px;
    border-radius: 0;
    background-color: var(--sb-bg-inset);
    border: 1px dashed var(--sb-border-subtle);
    font-family: var(--sb-font-mono);
    transition: border-color 120ms ease-out, background-color 120ms ease-out, opacity 120ms ease-out;
    text-align: center;

    &.error {
      border-color: var(--sb-danger);

      .subtitle {
        color: var(--sb-danger);
      }
    }

    &:not([aria-disabled="true"]) {
      cursor: pointer;

      &:hover, &:focus-visible, &.dragging {
        border-color: var(--sb-accent);
        background-color: var(--sb-accent-soft);
      }
    }

    &[aria-disabled="true"] {
      opacity: .6;
    }

    .icon {
      width: 28px;
      height: 28px;
      padding: 5px;
      box-sizing: content-box;
      background-color: var(--sb-accent);
      border: 1px solid var(--sb-border);
    }

    .title {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--sb-font-display);
      font-size: calc(14px * var(--sb-font-scale, 1));
      letter-spacing: 0.02em;
      color: var(--sb-text);
    }

    .subtitle {
      font-size: calc(12px * var(--sb-font-scale, 1));
      color: var(--sb-text-muted);
    }
  }
</style>
