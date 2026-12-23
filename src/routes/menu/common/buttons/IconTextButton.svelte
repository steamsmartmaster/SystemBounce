<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let title: string;
    export let icon: string;
    export let disabled = false;

    const dispatch = createEventDispatcher();
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<button class="icon-text-button" on:click={() => dispatch("click")} {disabled}>
    <div class="icon">
        <img src="img/menu/{icon}" alt={title}>
    </div>
    <div class="title">{title}</div>
</button>

<style lang="scss">

    .icon-text-button {
      display: flex;
      border: 1px solid var(--sb-border);
      border-radius: 0;
      box-shadow: 2px 2px 0 var(--sb-shadow);
      align-items: center;
      overflow: hidden;
      background-color: var(--sb-bg-secondary);
      color: var(--sb-text);
      padding: 0;
      transition: background-color 120ms ease-out, transform 120ms ease-out;

      &:not([disabled]):hover {
        background-color: var(--sb-bg-raised);
        cursor: pointer;

        .icon {
          background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
        }
      }

      &:not([disabled]):active {
        transform: translate(2px, 2px);
        box-shadow: none;
      }

      &[disabled] {
        opacity: .55;
      }
    }

    .icon {
      height: 50px;
      width: 50px;
      flex: 0 0 auto;
      background-color: var(--sb-accent);
      border-right: 1px solid var(--sb-border);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background-color 120ms ease-out;

      img {
        width: 24px;
        height: 24px;
      }
    }

    .title {
      font-family: var(--sb-font-display);
      font-size: calc(19px * var(--sb-font-scale, 1));
      letter-spacing: 0.03em;
      line-height: 1.2;
      color: var(--sb-text);
      padding: 0 16px;
      white-space: nowrap;
    }
</style>