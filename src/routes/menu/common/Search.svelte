<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import {escapeLayer} from "../../../integration/escape";

    let value = "";

    const dispatch = createEventDispatcher<{
        search: { query: string }
    }>();

    const layer = escapeLayer(() => {
        value = "";
        dispatch("search", {query: value});
    });
    $: layer.setOpen(value !== "");
</script>

<input class="search" type="text" placeholder="Search..." bind:value={value}
       on:input={() => dispatch("search", {query: value})} spellcheck="false">

<style lang="scss">

  .search {
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border);
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: calc(19px * var(--sb-font-scale, 1));
    border-radius: 0;
    background-image: url("/img/menu/icon-search.svg"), linear-gradient(var(--sb-accent), var(--sb-accent));
    background-repeat: no-repeat, no-repeat;
    background-position: 15px center, left center;
    background-size: 20px 20px, 50px 100%;
    padding: 13px 14px 13px 62px;
    flex: 1;
    min-width: 220px;
    height: 54px;
    transition: background-color 120ms ease-out, border-color 120ms ease-out;

    &::placeholder {
      color: var(--sb-text-muted);
    }

    &:hover {
      background-color: var(--sb-bg-raised);
    }

    &:focus {
      outline: none;
      border-color: var(--sb-accent);
      box-shadow: 0 0 0 1px var(--sb-accent);
    }
  }
</style>
