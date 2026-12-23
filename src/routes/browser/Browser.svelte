<script lang="ts">
    import type {Browser} from "../../integration/types.js";
    import {onMount} from "svelte";
    import {
        browserForceReload,
        browserGoBack,
        browserGoForward,
        browserNavigate,
        browserReload,
        getBrowser
    } from "../../integration/rest.js";
    import {listen} from "../../integration/ws";
    import type {BrowserUrlChangeEvent} from "../../integration/events";
    import {delay} from "../../integration/util";

    let browser: Browser;

    async function loadBrowser() {
        browser = await getBrowser();
    }

    onMount(async () => {
        await delay(250);
        await loadBrowser();
    });

    async function onKeyPress(event: KeyboardEvent) {
        if (event.key === "Enter") {
            await browserNavigate(browser.url);
        }
    }

    async function handleGo() {
        await browserNavigate(browser.url);
    }

    async function handleBack() {
        await browserGoBack();
    }

    async function handleForward() {
        await browserGoForward();
    }

    async function handleReload() {
        await browserReload();
    }

    async function handleForceReload() {
        await browserForceReload();
    }

    listen("browserUrlChange", (e: BrowserUrlChangeEvent) => {
        browser.url = e.url;
    });
</script>

<style>
    .browser-controls {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        position: fixed;
        bottom: 10px;
        left: 10px;
        right: 10px;
        background-color: var(--sb-bg-secondary);
        border: 1px solid var(--sb-border);
        padding: 8px 10px;
        border-radius: 0;
        box-shadow: 4px 4px 0 var(--sb-shadow);
        z-index: 10;
    }

    .address-bar {
        flex-grow: 1;
        margin: 0 4px;
    }

    input {
        width: 100%;
        padding: 8px 10px;
        border: 1px solid var(--sb-border);
        border-radius: 0;
        outline: none;
        font-family: var(--sb-font-mono);
        font-size: calc(13px * var(--sb-font-scale));
        background-color: var(--sb-bg-inset);
        color: var(--sb-text);
        box-shadow: inset 2px 2px 0 var(--sb-border-subtle);
    }

    input::placeholder {
        color: var(--sb-text-muted);
    }

    input:focus {
        border-color: var(--sb-accent);
        box-shadow: inset 0 0 0 1px var(--sb-accent);
        background-color: var(--sb-bg-raised);
    }

    button {
        background-color: var(--sb-accent);
        color: var(--sb-accent-text);
        border: 1px solid var(--sb-border);
        padding: 8px 12px;
        margin-left: 0;
        border-radius: 0;
        box-shadow: 2px 2px 0 var(--sb-shadow);
        cursor: pointer;
        font-family: var(--sb-font-display);
        font-size: calc(13px * var(--sb-font-scale));
        letter-spacing: 0.04em;
        text-transform: uppercase;
        line-height: 1.2;
        transition: background-color 120ms ease-out, transform 120ms ease-out;
    }

    button:hover:not(:disabled) {
        background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
    }

    button:active:not(:disabled) {
        transform: translate(2px, 2px);
        box-shadow: none;
    }

    button:disabled {
        background-color: var(--sb-bg-inset);
        color: var(--sb-text-muted);
        box-shadow: none;
        cursor: not-allowed;
    }

    button:focus-visible {
        outline: 2px solid var(--sb-accent);
        outline-offset: 1px;
    }
</style>

{#if browser}
    <div class="browser-controls">
        <button on:click={handleBack} aria-label="Back">&larr;</button>
        <button on:click={handleForward} aria-label="Forward">&rarr;</button>
        <button on:click={handleReload} aria-label="Reload">&#x21bb;</button>
        <div class="address-bar">
            <input id="url" bind:value={browser.url} on:keypress={onKeyPress} placeholder="Enter URL" />
        </div>
        <button on:click={handleGo}>Go</button>
        <button on:click={handleForceReload}>Force Reload</button>
    </div>
{/if}
