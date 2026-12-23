<script lang="ts">
    import {onDestroy, onMount} from "svelte";
    import {listen} from "../../../../integration/ws";
    import {getPlayerData} from "../../../../integration/rest";
    import {componentStyleAttr} from "../../../../theme/component_style";
    import {intToRgba, rgbaToHex} from "../../../../integration/util";
    import type {PlayerData} from "../../../../integration/types";

    export let settings: Record<string, any> = {};
    export let componentId = "";

    /** World radius of the radar in blocks at zoom 1.0. */
    const BASE_RANGE = 48;
    /** Radius of the outer range ring in SVG viewBox units at zoom 1.0. */
    const RING_R = 36;
    /**
     * The outer ring grows with Zoom but must stay inside the compass letters
     * (centred at radius 43.5 units, spanning roughly 40 to 47). Capping at 38
     * leaves clear air before N/E/S/W while still using the map's full field.
     */
    const MAX_RING_R = 38;
    /** Half-angle of the subtle heading cone, in radians. */
    const CONE_HALF = (25 * Math.PI) / 180;
    const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    /** Mirrors TargetHud: the backend repeats targetChange while a target is held. */
    const TARGET_STALE_MS = 2000;

    let player: PlayerData | null = null;
    let target: PlayerData | null = null;
    /** Unwrapped compass heading in degrees (0 = north, clockwise). */
    let headingDeg = 0;
    let now = new Date();
    let clockTimer: ReturnType<typeof setInterval> | null = null;
    let targetTimer: ReturnType<typeof setTimeout> | null = null;

    /* ---- helpers --------------------------------------------------------- */

    function num(value: unknown, fallback: number): number {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : fallback;
    }

    function bool(value: unknown, fallback: boolean): boolean {
        if (typeof value === "boolean") return value;
        if (typeof value === "number") return value !== 0;
        if (typeof value === "string") {
            const normalized = value.trim().toLowerCase();
            if (normalized === "true" || normalized === "1") return true;
            if (normalized === "false" || normalized === "0") return false;
        }
        return fallback;
    }

    function clamp(value: number, min: number, max: number): number {
        return Math.min(max, Math.max(min, value));
    }

    function pad2(value: number): string {
        return String(value).padStart(2, "0");
    }

    function norm360(degrees: number): number {
        return ((degrees % 360) + 360) % 360;
    }

    /**
     * Turn a per-component colour setting into a CSS colour, using the same
     * "0 / transparent alpha = follow the theme" rules as componentStyle.
     */
    function colorCss(value: unknown): string | null {
        if (typeof value === "number") {
            if (!Number.isFinite(value) || value === 0) return null;
            if (((value >>> 24) & 0xff) === 0) return null;
            return rgbaToHex(intToRgba(value >>> 0));
        }
        if (typeof value === "string") {
            const raw = value.trim();
            const match = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(raw);
            if (!match) return null;
            const hex = match[1];
            if (hex.length === 4 && hex[3] === "0") return null;
            if (hex.length === 8 && hex.slice(6) === "00") return null;
            return raw;
        }
        return null;
    }

    function xz(value: {x: number; z: number} | null | undefined): {x: number; z: number} | null {
        if (!value) return null;
        const x = Number(value.x);
        const z = Number(value.z);
        return Number.isFinite(x) && Number.isFinite(z) ? {x, z} : null;
    }

    /** Compass heading: Minecraft yaw 0 is south, 180 is north. */
    function headingFromYaw(yaw: number): number {
        return norm360(yaw + 180);
    }

    /** Follow the new heading along the shortest arc so the arrow never spins the long way. */
    function applyYaw(yaw: number) {
        const next = headingFromYaw(yaw);
        const current = norm360(headingDeg);
        const delta = ((next - current + 540) % 360) - 180;
        headingDeg += delta;
    }

    function applyPlayer(data: PlayerData | null | undefined) {
        if (!data || typeof data !== "object") return;
        player = data;
        const yaw = Number(data.yaw);
        if (Number.isFinite(yaw)) applyYaw(yaw);
    }

    function clearTargetTimer() {
        if (targetTimer !== null) {
            clearTimeout(targetTimer);
            targetTimer = null;
        }
    }

    function applyTarget(next: PlayerData | null | undefined) {
        target = next ?? null;
        clearTargetTimer();
        if (target) {
            targetTimer = setTimeout(() => {
                target = null;
                targetTimer = null;
            }, TARGET_STALE_MS);
        }
    }

    function formatDistance(distance: number): string {
        if (distance >= 1000) return `${(distance / 1000).toFixed(1)}km`;
        return `${Math.round(distance)}m`;
    }

    /** Map a world offset to radar viewBox coordinates (north-up, clockwise from up). */
    function blipGeometry(dx: number, dz: number, zoomLevel: number) {
        const distance = Math.hypot(dx, dz);
        const range = BASE_RANGE / zoomLevel;
        const outer = Math.min(RING_R * zoomLevel, MAX_RING_R);
        const radius = Math.min(distance / range, 1) * outer;
        const angle = Math.atan2(dx, -dz);
        return {
            x: 50 + radius * Math.sin(angle),
            y: 50 - radius * Math.cos(angle),
        };
    }

    function coordAxis(data: PlayerData, axis: "x" | "y" | "z"): string {
        const block = data.blockPosition ? Number(data.blockPosition[axis]) : NaN;
        if (Number.isFinite(block)) return String(Math.trunc(block));
        const exact = data.position ? Number(data.position[axis]) : NaN;
        if (Number.isFinite(exact)) return String(Math.floor(exact));
        return "--";
    }

    /* ---- settings -------------------------------------------------------- */

    $: size = clamp(Math.round(num(settings.size, 104)), 72, 180);
    $: zoom = clamp(num(settings.zoom, 1), 0.5, 2.5);
    $: ringOuter = Math.min(RING_R * zoom, MAX_RING_R);
    /** The heading cone shrinks with the scope so it never pokes past the outer ring. */
    $: coneR = Math.max(12, Math.min(31, ringOuter * 0.86));
    $: conePath =
        `M50 50 L${(50 - coneR * Math.sin(CONE_HALF)).toFixed(2)} ${(50 - coneR * Math.cos(CONE_HALF)).toFixed(2)} ` +
        `A${coneR.toFixed(2)} ${coneR.toFixed(2)} 0 0 1 ${(50 + coneR * Math.sin(CONE_HALF)).toFixed(2)} ${(50 - coneR * Math.cos(CONE_HALF)).toFixed(2)} Z`;
    $: rotation = settings.rotation === "Player" ? "Player" : "NorthUp";
    $: showEntities = bool(settings.showEntities, true);
    $: showCompass = bool(settings.showCompass, true);
    $: showClock = bool(settings.showClock, true);
    $: showCoords = bool(settings.showCoords, true);
    $: doubleBorder = settings.doubleBorder === true;
    $: compact = size < 96;
    /**
     * The radar range block only appears when the map column is tall enough
     * for three readouts (Size >= 104) or when it is the only block left in
     * the rail (compact with compass and target readouts off). Three rows at
     * fontScale 1.15 need ~103px, so dropping RNG below 104px keeps the rail
     * from ever outgrowing the square map.
     */
    $: showRange = size >= 104 || (!showCompass && !showEntities);

    $: compassColor = colorCss(settings.compassColor) ?? "var(--sb-text-muted)";
    // Effective fallback is --sb-text; when TextColor is overridden, the clock
    // follows it (unless ClockColor itself is set) so overrides stay coherent.
    $: clockColor = colorCss(settings.clockColor) ?? "var(--sb-comp-text, var(--sb-text))";

    $: rootStyle = [
        componentStyleAttr(settings, {
            bg: "mapBackground",
            border: "border",
            accent: "entityDot",
            text: "textColor",
        }),
        `--sb-minimap-compass:${compassColor}`,
        `--sb-minimap-clock:${clockColor}`,
        `--sb-minimap-size:${size}px`,
    ]
        .filter(Boolean)
        .join(";");

    /* ---- data ------------------------------------------------------------ */

    $: hasPlayer = player !== null;
    $: playerPos = player ? xz(player.position) ?? xz(player.blockPosition) : null;
    $: targetPos = target ? xz(target.position) : null;
    $: targetRel =
        playerPos && targetPos
            ? {dx: targetPos.x - playerPos.x, dz: targetPos.z - playerPos.z}
            : null;
    $: targetDist = targetRel ? Math.hypot(targetRel.dx, targetRel.dz) : null;
    $: targetDistText = targetDist === null ? "--" : formatDistance(targetDist);
    $: blip = showEntities && targetRel ? blipGeometry(targetRel.dx, targetRel.dz, zoom) : null;

    $: headingRound = Math.round(norm360(headingDeg)) % 360;
    $: headingText = hasPlayer ? `${String(headingRound).padStart(3, "0")}°` : "---°";
    $: headingCardinal = hasPlayer ? CARDINALS[Math.round(headingRound / 45) % 8] : "";
    $: rotorDeg = rotation === "Player" ? -headingDeg : 0;
    $: arrowDeg = rotation === "Player" ? 0 : headingDeg;
    $: mapStyle = `--sb-map-rotor:${Math.round(rotorDeg * 100) / 100}deg;--sb-map-arrow:${
        Math.round(arrowDeg * 100) / 100
    }deg`;

    $: rangeText = `${Math.round(BASE_RANGE / zoom)}m`;
    $: clockText = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

    $: coords =
        hasPlayer && player
            ? [coordAxis(player, "x"), coordAxis(player, "y"), coordAxis(player, "z")]
            : null;
    $: coordX = coords ? coords[0] : "--";
    $: coordY = coords ? coords[1] : "--";
    $: coordZ = coords ? coords[2] : "--";

    $: mapLabel = !hasPlayer
        ? "Radar map, no signal"
        : "Radar map, facing " +
          headingCardinal +
          " " +
          headingText +
          (showEntities
              ? target
                  ? targetDist !== null
                      ? `, target ${targetDistText} away`
                      : ", target position unknown"
                  : ", no target"
              : "");

    /* ---- lifecycle ------------------------------------------------------- */

    listen("clientPlayerData", event => applyPlayer(event?.playerData));
    listen("targetChange", event => applyTarget(event?.target));

    onMount(() => {
        now = new Date();
        clockTimer = setInterval(() => {
            now = new Date();
        }, 1000);

        // REST is only a warm start; the websocket event stays authoritative.
        getPlayerData()
            .then(data => {
                if (!player && data) applyPlayer(data);
            })
            .catch(() => {
                /* Leave the "NO SIGNAL" state in place until the websocket delivers. */
            });
    });

    onDestroy(() => {
        if (clockTimer !== null) {
            clearInterval(clockTimer);
            clockTimer = null;
        }
        clearTargetTimer();
    });
</script>

<div
    class="minimap"
    class:double={doubleBorder}
    class:compact={compact}
    style={rootStyle}
    data-component-id={componentId || undefined}
>
    <header class="titlebar">
        {#if !compact || !showClock}
            <span class="mark" aria-hidden="true"></span>
        {/if}
        <span class="caption">MINIMAP</span>
        {#if !compact}
            <span class="stripes" aria-hidden="true"></span>
        {/if}
        {#if showClock}
            <time class="clock" datetime={clockText}>{clockText}</time>
        {/if}
    </header>

    <div class="body">
        <div class="map">
            <svg
                class="radar"
                viewBox="0 0 100 100"
                role="img"
                aria-label={mapLabel}
                style={mapStyle}
            >
                <g class="rotor">
                    <g class="grid" aria-hidden="true">
                        {#each [25, 50, 75] as line}
                            <line x1={line} y1="0" x2={line} y2="100" />
                            <line x1="0" y1={line} x2="100" y2={line} />
                        {/each}
                    </g>
                    <g class="rings" aria-hidden="true">
                        <circle class="ring ring-inner" cx="50" cy="50" r={ringOuter * 0.34} />
                        <circle class="ring ring-mid" cx="50" cy="50" r={ringOuter * 0.67} />
                        <circle class="ring ring-outer" cx="50" cy="50" r={ringOuter} />
                    </g>
                    <circle class="center-mark" cx="50" cy="50" r="1.3" aria-hidden="true" />
                    {#if blip}
                        <!-- Drawn under the compass so a contact sitting on the rim
                             never hides N/E/S/W when the scope is zoomed in. -->
                        <g
                            class="blip"
                            transform={`translate(${blip.x.toFixed(2)} ${blip.y.toFixed(2)})`}
                            aria-hidden="true"
                        >
                            <circle class="blip-halo" r="5.2" />
                            <circle class="blip-ring" r="5.7" />
                            <circle class="blip-dot" r="2.8" />
                        </g>
                    {/if}
                    {#if showCompass}
                        <g class="rose" aria-hidden="true">
                            <text
                                class="cardinal"
                                x="50"
                                y="6.5"
                                text-anchor="middle"
                                dominant-baseline="central">N</text
                            >
                            <text
                                class="cardinal"
                                x="93.5"
                                y="50"
                                text-anchor="middle"
                                dominant-baseline="central">E</text
                            >
                            <text
                                class="cardinal"
                                x="50"
                                y="93.5"
                                text-anchor="middle"
                                dominant-baseline="central">S</text
                            >
                            <text
                                class="cardinal"
                                x="6.5"
                                y="50"
                                text-anchor="middle"
                                dominant-baseline="central">W</text
                            >
                        </g>
                    {/if}
                </g>
                {#if showCompass}
                    <g class="brackets" aria-hidden="true">
                        <path d="M 6 15 V 6 H 15" />
                        <path d="M 85 6 H 94 V 15" />
                        <path d="M 94 85 V 94 H 85" />
                        <path d="M 15 94 H 6 V 85" />
                    </g>
                {/if}
                {#if hasPlayer}
                    <g class="arrow" aria-hidden="true">
                        <path class="heading-cone" d={conePath} />
                        <path class="arrow-halo" d="M50 41.5 L57.4 59 L50 55.2 L42.6 59 Z" />
                        <path class="arrow-body" d="M50 41.5 L57.4 59 L50 55.2 L42.6 59 Z" />
                    </g>
                {/if}
            </svg>
            {#if !hasPlayer}
                <div class="nosignal" role="status">
                    <span class="nosignal-dot" aria-hidden="true"></span>
                    <span>NO SIGNAL</span>
                </div>
            {/if}
        </div>

        <aside class="rail" aria-label="Survey readouts">
            {#if showCompass}
                <div class="readout">
                    <span class="readout-label">HDG</span>
                    <span class="readout-value">
                        <span class="heading-num">{headingText}</span>
                        {#if hasPlayer}<span class="heading-dir">{headingCardinal}</span>{/if}
                    </span>
                </div>
            {/if}
            {#if showEntities}
                <div class="readout">
                    <span class="readout-label">TGT</span>
                    <span class="readout-value">
                        {#if target}<span class="target-dot" aria-hidden="true"></span>{/if}
                        <span class="readout-num" class:dim={!target || targetDist === null}
                            >{targetDistText}</span
                        >
                    </span>
                </div>
            {/if}
            {#if showRange}
                <div class="readout">
                    <span class="readout-label">RNG</span>
                    <span class="readout-value"><span class="readout-num">{rangeText}</span></span>
                </div>
            {/if}
        </aside>
    </div>

    {#if showCoords}
        <footer class="statusbar">
            <div class="coords" class:muted={!coords}>
                <span class="axis">X</span><span class="coord">{coordX}</span>
                <span class="sep" aria-hidden="true">·</span>
                <span class="axis">Y</span><span class="coord">{coordY}</span>
                <span class="sep" aria-hidden="true">·</span>
                <span class="axis">Z</span><span class="coord">{coordZ}</span>
            </div>
        </footer>
    {/if}
</div>

<style>
    /* ---- shell ----------------------------------------------------------- */

    .minimap {
        position: relative;
        display: inline-block;
        width: max-content;
        box-sizing: border-box;
        overflow: hidden;
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        border-radius: var(--sb-comp-radius, var(--sb-radius));
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-mono);
        line-height: 1.2;
        text-align: left;
        user-select: none;
        -webkit-user-select: none;
        /* Hard System 6 offset shadow (moderated); keeps the double-border
           inset ring from componentStyleAttr as an extra shadow layer. */
        box-shadow:
            var(--sb-comp-inner, 0 0 0 transparent),
            2px 2px 0 color-mix(in srgb, var(--sb-shadow) 38%, transparent);
    }

    .minimap.double {
        padding: 4px;
    }

    /* ---- title strip ----------------------------------------------------- */

    .titlebar {
        display: flex;
        align-items: center;
        gap: 5px;
        box-sizing: border-box;
        min-height: 24px;
        padding: 4px 6px;
        overflow: hidden;
        /* Same strip recipe as BlockCounter: a 10% ink wash over the component
           surface, so a MapBackground/Border override keeps the whole panel
           coherent instead of leaving a theme-coloured strip behind. */
        background-color: color-mix(
            in srgb,
            var(--sb-comp-border, var(--sb-border)) 10%,
            var(--sb-comp-bg, var(--sb-hud-bg))
        );
        border-bottom: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .mark {
        position: relative;
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 9px;
        height: 9px;
        box-sizing: border-box;
        border: 1px solid var(--sb-comp-border, var(--sb-border));
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    }

    .mark::after {
        content: "";
        width: 3px;
        height: 3px;
        background-color: var(--sb-comp-accent, var(--sb-accent));
    }

    .caption {
        flex: 0 0 auto;
        font-family: var(--sb-font-display);
        font-size: calc(11px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.06em;
        color: var(--sb-comp-text, var(--sb-text));
        white-space: nowrap;
    }

    .stripes {
        flex: 1 1 8px;
        min-width: 8px;
        align-self: center;
        height: 10px;
        background-image: repeating-linear-gradient(
            180deg,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 55%, transparent) 0,
            color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 55%, transparent) 1px,
            transparent 1px,
            transparent 3px
        );
    }

    .clock {
        flex: 0 0 auto;
        display: inline-block;
        margin-left: auto;
        box-sizing: border-box;
        padding: 2px 4px;
        border: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 55%, transparent);
        background-color: color-mix(
            in srgb,
            var(--sb-comp-border, var(--sb-border)) 10%,
            var(--sb-comp-bg, var(--sb-hud-bg))
        );
        color: var(--sb-minimap-clock, var(--sb-text));
        font-family: var(--sb-font-mono);
        font-size: calc(14px * var(--sb-font-scale));
        line-height: 1;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    /* Compact title (Size < 96px): mark and stripes would crowd the caption
       and clock out of the narrow strip, so only the caption and clock stay. */
    .minimap.compact .titlebar {
        gap: 5px;
        padding: 4px 5px;
    }

    .minimap.compact .caption {
        letter-spacing: 0.03em;
    }

    .minimap.compact .clock {
        padding: 2px 3px;
    }

    /* ---- body: radar + readout rail -------------------------------------- */

    .body {
        display: flex;
        align-items: stretch;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    }

    .map {
        position: relative;
        flex: 0 0 auto;
        width: var(--sb-minimap-size, 104px);
        height: var(--sb-minimap-size, 104px);
        overflow: hidden;
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    }

    .radar {
        display: block;
        width: 100%;
        height: 100%;
        overflow: hidden;
        user-select: none;
        -webkit-user-select: none;
    }

    .rotor {
        transform-box: view-box;
        transform-origin: 50px 50px;
        transform: rotate(var(--sb-map-rotor, 0deg));
        transition: transform 160ms ease-out;
    }

    .arrow {
        transform-box: view-box;
        transform-origin: 50px 50px;
        transform: rotate(var(--sb-map-arrow, 0deg));
        transition: transform 160ms ease-out;
    }

    .grid line {
        stroke: color-mix(in srgb, var(--sb-border-subtle) 35%, transparent);
        stroke-width: 1px;
        vector-effect: non-scaling-stroke;
    }

    .ring {
        fill: none;
        stroke-width: 1px;
        vector-effect: non-scaling-stroke;
    }

    .ring-inner {
        stroke: color-mix(in srgb, var(--sb-minimap-compass, var(--sb-text-muted)) 30%, transparent);
    }

    .ring-mid {
        stroke: color-mix(in srgb, var(--sb-minimap-compass, var(--sb-text-muted)) 42%, transparent);
    }

    .ring-outer {
        stroke: color-mix(in srgb, var(--sb-minimap-compass, var(--sb-text-muted)) 58%, transparent);
    }

    .center-mark {
        fill: color-mix(in srgb, var(--sb-minimap-compass, var(--sb-text-muted)) 70%, transparent);
    }

    .cardinal {
        font-family: var(--sb-font-display);
        font-size: calc(9px * var(--sb-font-scale));
        letter-spacing: 0.04em;
        fill: var(--sb-minimap-compass, var(--sb-text-muted));
    }

    .brackets path {
        fill: none;
        stroke: color-mix(in srgb, var(--sb-minimap-compass, var(--sb-text-muted)) 62%, transparent);
        stroke-width: 1px;
        vector-effect: non-scaling-stroke;
    }

    .blip {
        animation: blip-in 160ms ease-out both;
    }

    .blip-halo {
        fill: none;
        stroke: var(--sb-comp-bg, var(--sb-hud-bg));
        stroke-width: 3.2px;
    }

    .blip-ring {
        fill: none;
        stroke: var(--sb-comp-accent, var(--sb-accent));
        stroke-width: 0.9px;
        opacity: 0.6;
    }

    .blip-dot {
        fill: var(--sb-comp-accent, var(--sb-accent));
    }

    .heading-cone {
        fill: color-mix(in srgb, var(--sb-minimap-compass, var(--sb-text-muted)) 11%, transparent);
    }

    .arrow-halo {
        fill: var(--sb-comp-bg, var(--sb-hud-bg));
        stroke: var(--sb-comp-bg, var(--sb-hud-bg));
        stroke-width: 3px;
        stroke-linejoin: round;
    }

    .arrow-body {
        fill: var(--sb-comp-text, var(--sb-text));
        stroke: var(--sb-comp-text, var(--sb-text));
        stroke-width: 0.6px;
        stroke-linejoin: round;
    }

    .nosignal {
        position: absolute;
        left: 50%;
        top: 50%;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        box-sizing: border-box;
        padding: 3px 6px;
        transform: translate(-50%, -50%);
        border: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 55%, transparent);
        background-color: var(--sb-comp-bg, var(--sb-hud-bg));
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-display);
        font-size: calc(9px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.08em;
        white-space: nowrap;
        pointer-events: none;
    }

    .nosignal-dot {
        flex: 0 0 auto;
        width: 5px;
        height: 5px;
        background-color: var(--sb-danger);
    }

    .minimap.compact .nosignal {
        gap: 0;
        padding: 3px 5px;
        font-size: calc(8px * var(--sb-font-scale));
    }

    .minimap.compact .nosignal-dot {
        display: none;
    }

    /* ---- readout rail ----------------------------------------------------- */

    .rail {
        display: flex;
        /* The readout column grows with the theme's HUD font scale so the
           "HDG 042° NE" row never clips at fontScale 1.15 (and stays snug at
           0.85), while the map itself keeps its explicit Size. */
        flex: 1 1 calc(46px * var(--sb-font-scale, 1));
        flex-direction: column;
        justify-content: space-between;
        gap: 2px;
        box-sizing: border-box;
        width: calc(46px * var(--sb-font-scale, 1));
        min-width: calc(46px * var(--sb-font-scale, 1));
        padding: 4px 5px;
        overflow: hidden;
        border-left: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .readout {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .readout + .readout {
        padding-top: 3px;
        border-top: 1px solid color-mix(in srgb, var(--sb-comp-border, var(--sb-border)) 55%, transparent);
    }

    .readout-label {
        font-family: var(--sb-font-display);
        font-size: calc(9px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.08em;
        color: var(--sb-comp-text, var(--sb-text-muted));
        white-space: nowrap;
    }

    .readout-value {
        display: flex;
        align-items: baseline;
        gap: 3px;
        min-width: 0;
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-mono);
        font-size: calc(13px * var(--sb-font-scale));
        line-height: 1;
        white-space: nowrap;
    }

    .heading-num {
        font-size: calc(14px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.01em;
        font-variant-numeric: tabular-nums;
    }

    .heading-dir {
        font-family: var(--sb-font-display);
        font-size: calc(9px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.03em;
        color: var(--sb-comp-text, var(--sb-text-muted));
    }

    .target-dot {
        flex: 0 0 auto;
        align-self: center;
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background-color: var(--sb-comp-accent, var(--sb-accent));
        box-shadow: 0 0 0 1px color-mix(in srgb, var(--sb-comp-bg, var(--sb-hud-bg)) 85%, transparent);
    }

    .readout-num {
        font-variant-numeric: tabular-nums;
    }

    .readout-num.dim {
        /* Muted "no contact" placeholder that also works when TextColor is
           overridden (a fixed muted token would vanish against a custom bg). */
        opacity: 0.55;
    }

    /* ---- coordinate footer ------------------------------------------------ */

    .statusbar {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        min-height: 23px;
        padding: 4px 6px;
        overflow: hidden;
        background-color: color-mix(
            in srgb,
            var(--sb-comp-border, var(--sb-border)) 10%,
            var(--sb-comp-bg, var(--sb-hud-bg))
        );
        border-top: 1px solid var(--sb-comp-border, var(--sb-border));
    }

    .coords {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        color: var(--sb-comp-text, var(--sb-text));
        font-family: var(--sb-font-mono);
        font-size: calc(13px * var(--sb-font-scale));
        line-height: 1;
        letter-spacing: 0.01em;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
    }

    .axis {
        font-family: var(--sb-font-display);
        font-size: calc(9px * var(--sb-font-scale));
        letter-spacing: 0.06em;
        color: var(--sb-comp-text, var(--sb-text-muted));
    }

    .coord {
        margin-left: 2px;
        color: var(--sb-comp-text, var(--sb-text));
    }

    .coords.muted .coord {
        color: var(--sb-comp-text, var(--sb-text-muted));
    }

    .sep {
        margin: 0 4px;
        color: var(--sb-comp-text, var(--sb-text-muted));
    }

    @keyframes blip-in {
        from {
            opacity: 0;
        }
        to {
            opacity: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .rotor,
        .arrow {
            transition: none;
        }

        .blip {
            animation: none;
        }
    }
</style>
