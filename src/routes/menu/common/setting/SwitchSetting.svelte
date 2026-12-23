<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let value: boolean;
    export let title: string;

    const dispatch = createEventDispatcher();
</script>

<label class="switch-setting">
    <span class="switch">
        <input type="checkbox" bind:checked={value} on:change={() => dispatch("change")}/>
        <span class="slider"></span>
    </span>

    <span class="title">{title}</span>
</label>

<style lang="scss">

  .switch-setting {
    display: flex;
    align-items: center;
    cursor: pointer;
  }

  .title {
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: calc(18px * var(--sb-font-scale, 1));
    margin-left: 10px;
    font-weight: 500;
    line-height: 1.2;
  }

  .slider {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    transition: background-color 140ms ease-out;

    &::before {
      position: absolute;
      content: "";
      height: 14px;
      width: 14px;
      top: 4px;
      left: 4px;
      background-color: var(--sb-text-muted);
      transition: transform 140ms ease-out, background-color 140ms ease-out;
      border-radius: 0;
    }
  }

  .switch {
    position: relative;
    display: flex;
    flex: 0 0 auto;
    width: 42px;
    height: 25px;
    align-items: center;
    margin: 0 2px;

    input {
      display: none;
    }

    input:checked + .slider {
      background-color: var(--sb-accent);
    }

    input:checked + .slider:before {
      transform: translateX(18px);
      background-color: var(--sb-accent-text);
    }

    input:focus-visible + .slider {
      box-shadow: 0 0 0 1px var(--sb-accent);
    }
  }
</style>
