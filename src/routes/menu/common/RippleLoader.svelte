<script lang="ts">
  const { size = 80 } = $props();
</script>

<div class="lds-ripple" style="--size: {size}px;"><div></div><div></div></div>

<style lang="scss">
  /*
  Taken from https://loading.io/css/
  Rewritten to animate transform/opacity only.
 */

  .lds-ripple {
    color: var(--sb-accent);
  }

  .lds-ripple,
  .lds-ripple div {
    box-sizing: border-box;
  }

  .lds-ripple {
    display: inline-block;
    position: relative;
    width: var(--size);
    height: var(--size);
  }

  .lds-ripple div {
    position: absolute;
    inset: 0;
    border: 3px solid currentColor;
    opacity: 1;
    border-radius: 0;
    transform-origin: center;
    animation: lds-ripple 1s cubic-bezier(0, 0.2, 0.8, 1) infinite;
  }

  .lds-ripple div:nth-child(2) {
    animation-delay: -0.5s;
  }

  @keyframes lds-ripple {
    0% {
      transform: scale(0.1);
      opacity: 0;
    }
    4.9% {
      transform: scale(0.1);
      opacity: 0;
    }
    5% {
      transform: scale(0.1);
      opacity: 1;
    }
    100% {
      transform: scale(1);
      opacity: 0;
    }
  }
</style>
