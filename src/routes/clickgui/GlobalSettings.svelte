<script lang="ts">
    import {onMount} from "svelte";
    import type {ConfigurableSetting} from "../../integration/types";
    import {getGlobalSettings, setGlobalSettings} from "../../integration/rest";
    import GenericSetting from "./setting/common/GenericSetting.svelte";

    let globalSettings = $state<ConfigurableSetting | null>(null);

    async function fetchGlobalSettings() {
        globalSettings = await getGlobalSettings();
    }

    async function updateGlobalSettings() {
        if (!globalSettings) return;

        await setGlobalSettings($state.snapshot(globalSettings));
        await fetchGlobalSettings();
    }

    onMount(() => {
        fetchGlobalSettings();
    });
</script>

{#if globalSettings}
    <div class="settings">
        <div class="settings-head">
            <span class="mark" aria-hidden="true"></span>
            <span class="caption">Global</span>
            <span class="stripes" aria-hidden="true"></span>
        </div>
        <div class="settings-body">
            {#each globalSettings.value as _, i (globalSettings.value[i].name)}
                <GenericSetting
                        path="clickgui.settings"
                        bind:setting={globalSettings.value[i]}
                        on:change={updateGlobalSettings}
                />
            {/each}
        </div>
    </div>
{/if}

<style lang="scss">
  .settings {
    border: 1px solid var(--sb-border-subtle);
    background-color: var(--sb-bg-inset);
    overflow: hidden;
  }

  .settings-head {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 6px;
    background-color: var(--sb-titlebar-bg);
    border-bottom: 1px solid var(--sb-border-subtle);
  }

  .mark {
    flex: 0 0 auto;
    width: 6px;
    height: 6px;
    background-color: var(--sb-accent);
    border: 1px solid var(--sb-border);
  }

  .caption {
    font-family: var(--sb-font-display);
    font-size: calc(10px * var(--sb-font-scale));
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--sb-titlebar-text);
    white-space: nowrap;
  }

  .stripes {
    flex: 1 1 auto;
    min-width: 10px;
    height: 4px;
    background-image: repeating-linear-gradient(
            to bottom,
            var(--sb-titlebar-stripe) 0,
            var(--sb-titlebar-stripe) 1px,
            transparent 1px,
            transparent 2px
    );
  }

  .settings-body {
    padding: 2px 8px 4px;
  }
</style>
