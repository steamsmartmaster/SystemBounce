<script lang="ts">
    import RippleLoader from "../../RippleLoader.svelte";

    export let url: string;

    let previewImageLoaded = false;
</script>

<div class="avatar-wrapper">
    {#if !previewImageLoaded}
        <div class="loader">
            <RippleLoader size={48} />
        </div>
    {/if}

    <img class="avatar" on:load={() => previewImageLoaded = true} src={url} alt="avatar">
</div>

<style lang="scss">
  .avatar-wrapper {
    grid-area: a;
    height: 42px;
    width: 42px;
    position: relative;
    flex: 0 0 auto;
  }

  .avatar {
    height: 100%;
    width: 100%;
    border: 1px solid var(--sb-border);
    border-radius: 0;
    background-color: var(--sb-bg-inset);
    object-fit: cover;
    image-rendering: pixelated;
    display: block;
  }

  .loader {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }
</style>
