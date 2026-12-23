<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let value: boolean;
    export let name: string;

    const dispatch = createEventDispatcher();
</script>

<label class="switch-container">
    <span class="switch">
        <input type="checkbox" bind:checked={value} on:change={() => dispatch("change")}/>
        <span class="slider"></span>
    </span>

    <span class="name">{name}</span>
</label>

<style lang="scss">
  /* System 6 checkbox: square track, square thumb, 1px hard border. */
  .switch-container {
    display: flex;
    align-items: center;
    cursor: pointer;
    min-width: 0;
  }

  .name {
    font-family: var(--sb-font-mono);
    font-weight: 400;
    color: var(--sb-text);
    font-size: calc(12px * var(--sb-font-scale));
    margin-left: 8px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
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
    height: 12px;
    box-sizing: border-box;

    &::before {
      position: absolute;
      content: "";
      height: 8px;
      width: 8px;
      top: 1px;
      left: 1px;
      background-color: var(--sb-text-muted);
      border-radius: 0;
      transition: transform 140ms ease-out;
    }
  }

  .switch {
    position: relative;
    flex: 0 0 auto;
    width: 24px;
    height: 12px;

    input {
      display: none;
    }

    input:checked + .slider {
      background-color: var(--sb-accent-soft);
      border-color: var(--sb-accent);
    }

    input:checked + .slider:before {
      transform: translateX(12px);
      background-color: var(--sb-accent);
    }

    input:focus-visible + .slider {
      outline: 1px solid var(--sb-accent);
      outline-offset: 1px;
    }
  }
</style>
