<script lang="ts">
    export let icon: string;
    export let title: string;
    export let type = "text";
    export let value = "";
    export let maxLength: number | null = null;
    export let pattern: string | null = null;
</script>

<div class="icon-text-input">
    <div class="icon">
        <img src="img/menu/icon-{icon}.svg" alt={icon}>
    </div>
    {#if type === "text"}
        <input {pattern} maxlength={maxLength} class="input" spellcheck="false" type="text" placeholder={title} bind:value={value} autocomplete="off">
    {:else if type === "password"}
        <input {pattern} maxlength={maxLength} class="input" type="password" placeholder={title} bind:value={value} autocomplete="off">
    {/if}
    <div class="button-container">
        <slot />
    </div>
</div>

<style lang="scss">

  .icon-text-input {
    display: grid;
    grid-template-columns: max-content 1fr max-content;
    background-color: var(--sb-bg-inset);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 2px 2px 0 var(--sb-shadow);
    min-height: 52px;
    transition: border-color 120ms ease-out;

    &:focus-within {
      border-color: var(--sb-accent);
      box-shadow: 0 0 0 1px var(--sb-accent), 2px 2px 0 var(--sb-shadow);
    }
  }

  .icon {
    height: 52px;
    width: 52px;
    background-color: var(--sb-accent);
    border-right: 1px solid var(--sb-border);
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0;

    img {
      width: 24px;
      height: 24px;
    }
  }

  .input {
    color: var(--sb-text);
    font-family: var(--sb-font-mono);
    font-size: calc(17px * var(--sb-font-scale, 1));
    background-color: transparent;
    border: none;
    padding: 0 12px;
    border-radius: 0;
    margin: 0;
    width: 100%;
    min-width: 0;
    height: 50px;

    &::placeholder {
      color: var(--sb-text-muted);
    }

    &:focus {
      outline: none;
    }

    &:invalid {
      box-shadow: inset 0 0 0 1px var(--sb-danger);
    }
  }

  .button-container {
    display: flex;
    align-items: center;
    padding-right: 4px;
  }
</style>
