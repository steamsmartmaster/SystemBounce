<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import type {BlockHitResult, ModuleSetting, Setting, Vec, Vec3Setting, VecAxis} from "../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import {getCrosshairData, getPlayerData} from "../../../integration/rest";

    export let setting: ModuleSetting;
    export let vecAxes: VecAxis[];
    export let step: number;

    const cSetting = setting as Setting<Vec<typeof vecAxes[number]>>;
    const useLocateButton = (setting as Vec3Setting).useLocateButton ?? false;

    const dispatch = createEventDispatcher();

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }

    async function locate() {
        const hitResult = await getCrosshairData();

        if (hitResult.type === "block") {
            const blockHitResult = hitResult as BlockHitResult;
            (cSetting as Vec3Setting).value = blockHitResult.blockPos;
        } else {
            const playerData = await getPlayerData();
            (cSetting as Vec3Setting).value = playerData.blockPosition;
        }
        handleChange();
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <div class="input-group"
         style="grid-template-columns: repeat({vecAxes.length}, 1fr) {useLocateButton ? '20px' : ''}">
        {#each vecAxes as axis (axis)}
            <input
                    type="number"
                    {step}
                    class="value"
                    spellcheck="false"
                    placeholder={axis.toUpperCase()}
                    bind:value={cSetting.value[axis]}
                    on:input={handleChange}
            />
        {/each}
        {#if useLocateButton}
            <button class="locate-btn" on:click={locate} title="Locate">&#x2299;</button>
        {/if}
    </div>
</div>

<style lang="scss">

  .setting {
    padding: 6px 0;
  }

  .name {
    font-family: var(--sb-font-mono);
    font-weight: 400;
    color: var(--sb-text);
    font-size: calc(12px * var(--sb-font-scale));
    margin-bottom: 5px;
  }

  .input-group {
    display: grid;
    column-gap: 5px;

    input.value {
      width: 100%;
      background-color: var(--sb-bg-inset);
      font-family: var(--sb-font-mono);
      font-size: calc(12px * var(--sb-font-scale));
      color: var(--sb-text);
      border: 1px solid var(--sb-border-subtle);
      padding: 5px;
      border-radius: 0;
      box-sizing: border-box;
      outline: none;
      appearance: textfield;

      &::placeholder {
        color: var(--sb-text-muted);
      }

      &:hover {
        border-color: var(--sb-border);
      }

      &:focus {
        border-color: var(--sb-accent);
        background-color: var(--sb-bg-secondary);
      }

      &::-webkit-scrollbar {
        background-color: transparent;
      }

      /* Hide the number input spinner buttons */
      &::-webkit-outer-spin-button,
      &::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }
    }

    .locate-btn {
      display: block;
      background-color: var(--sb-bg-secondary);
      border: 1px solid var(--sb-border-subtle);
      border-radius: 0;
      cursor: pointer;
      color: var(--sb-text);
      font-size: calc(12px * var(--sb-font-scale));
      text-align: center;
      padding: 0;

      &:hover {
        border-color: var(--sb-accent);
        color: var(--sb-accent);
      }
    }
  }
</style>
