<script lang="ts">
    export let icon: string;

    $: iconPath = `img/menu/icon-${icon}.svg`;
    $: iconUrl = typeof document !== "undefined" ? new URL(iconPath, document.baseURI).href : iconPath;
</script>

<span
        class="title-button-icon"
        aria-hidden="true"
        style={`mask-image: url('${iconUrl}');`}
>
    <img class="title-button-icon-size" src={iconPath} alt="" />
</span>

<style>
    .title-button-icon {
        display: inline-block;
        background-color: currentColor;
        mask-position: center;
        mask-repeat: no-repeat;
        mask-size: contain;
    }

    .title-button-icon-size {
        display: block;
        visibility: hidden;
    }
</style>
