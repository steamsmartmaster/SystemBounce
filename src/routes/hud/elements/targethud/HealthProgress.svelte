<script lang="ts">
    export let maxHealth: number = 20;
    export let health: number = 0;
    export let absorption: number = 0;

    $: total = Math.max(0, Number(maxHealth) || 0) + Math.max(0, Number(absorption) || 0);
    $: healthRatio = total > 0 ? clamp01(Math.max(0, Number(health) || 0) / total) : 0;
    $: absorptionRatio = total > 0 ? Math.min(clamp01(Math.max(0, Number(absorption) || 0) / total), 1 - healthRatio) : 0;
    $: healthPercent = healthRatio * 100;
    $: absorptionPercent = absorptionRatio * 100;

    function clamp01(value: number): number {
        return Math.min(1, Math.max(0, value));
    }
</script>

<div
    class="health-progress"
    role="progressbar"
    aria-label="Health"
    aria-valuemin={0}
    aria-valuemax={Math.round(Math.max(0, Number(maxHealth) || 0))}
    aria-valuenow={Math.round(Math.max(0, Number(health) || 0))}
>
    <div class="health-fill" style="width: {healthPercent}%"></div>
    <div class="absorption-fill" style="left: {healthPercent}%; width: {absorptionPercent}%"></div>
    <div class="ticks" aria-hidden="true"></div>
</div>

<style lang="scss">
    .health-progress {
        position: relative;
        height: 10px;
        background-color: color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 16%, transparent);
        border-top: 1px solid var(--sb-comp-border, var(--sb-border));
        overflow: hidden;
    }

    .health-fill {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        background-color: var(--sb-comp-accent, var(--sb-danger));
    }

    .absorption-fill {
        position: absolute;
        top: 0;
        bottom: 0;
        background: repeating-linear-gradient(
            135deg,
            var(--sb-warning) 0 3px,
            color-mix(in srgb, var(--sb-warning) 55%, transparent) 3px 6px
        );
    }

    .ticks {
        position: absolute;
        inset: 0;
        background: repeating-linear-gradient(
            90deg,
            transparent 0 calc(10% - 1px),
            color-mix(in srgb, var(--sb-comp-bg, var(--sb-hud-bg)) 70%, transparent) calc(10% - 1px) 10%
        );
        pointer-events: none;
    }
</style>
