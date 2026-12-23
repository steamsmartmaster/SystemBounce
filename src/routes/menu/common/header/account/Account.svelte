<script lang="ts">
    import ToolTip from "../../ToolTip.svelte";
    import {
        directLoginToCrackedAccount,
        getAccounts,
        getSession,
        loginToAccount,
        openScreen,
        randomUsername
    } from "../../../../../integration/rest";
    import {onMount} from "svelte";
    import {listen} from "../../../../../integration/ws";
    import {location} from "svelte-spa-router";
    import {fade, fly, slide} from "svelte/transition";
    import type {Account} from "../../../../../integration/types";
    import Avatar from "./Avatar.svelte";
    import {notification} from "../notification_store";
    import RippleLoader from "../../RippleLoader.svelte";
    import {isLoggingIn} from "../../../altmanager/altmanager_store";
    import {isAnniversary} from "../../../../../util/utils";
    import {escapeLayer} from "../../../../../integration/escape";

    let username = "";
    let service = "";
    let avatar = "";
    let online = true;

    let expanded = false;
    let accountElement: HTMLElement;
    let headerElement: HTMLElement;

    let searchQuery = "";
    let accounts: Account[] = [];

    $: renderedAccounts = accounts.filter(a => a.username.toLowerCase().includes(searchQuery.toLowerCase()) || searchQuery === "");

    $: inAccountManager = $location === "/altmanager";
    $: inTitle = $location === "/title";

    async function refreshSession() {
        const session = await getSession();
        username = session.username;
        service = session.service;
        avatar = session.avatar;
        online = session.online;
    }

    async function refreshAccounts() {
        accounts = await getAccounts();
    }

    onMount(async () => {
        await refreshSession();
        await refreshAccounts();
    });

    listen("session", async () => {
        await refreshSession();
    });

    listen("accountManagerRemoval", async () => {
        await refreshAccounts();
    });

    listen("accountManagerAddition", async () => {
        await refreshAccounts();
    });

    function handleWindowClick(e: MouseEvent) {
        if (!accountElement.contains(e.target as Node)) {
            expanded = false;
            searchQuery = "";
        }
    }

    function handleSelectClick(e: MouseEvent) {
        if (!expanded) {
            // Prevent icon buttons from opening quick switcher
            expanded = !(e.target as HTMLElement).classList.contains("icon");
        } else {
            expanded = !headerElement.contains(e.target as Node);
        }

        if (!expanded) {
            searchQuery = "";
        }
    }

    const layer = escapeLayer(() => {
        expanded = false;
        searchQuery = "";
    });
    $: layer.setOpen(expanded);

    async function login(account: Account) {
        notification.set({
            title: "AltManager",
            message: "Logging in...",
            error: false
        });

        await loginToAccount(account.id);
    }

    async function loginWithRandomUsername() {
        const username = await randomUsername();
        await directLoginToCrackedAccount(username, false);
    }
</script>

<svelte:window on:click={handleWindowClick}/>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="account" class:expanded bind:this={accountElement} on:click={handleSelectClick}>
    <div class="header" bind:this={headerElement}>
        {#if $isLoggingIn}
            <div class="avatar-wrapper" transition:fade={{ duration: 140 }}>
                <RippleLoader size={44} />
            </div>
        {:else}
            <div class="avatar-wrapper">
                <object data={avatar} type="image/png" class="avatar" aria-label="avatar" in:fade={{ duration: 140 }}>
                    <img src="img/steve.png" alt=avatar class="avatar">
                </object>

                {#if isAnniversary() && inTitle}
                    <img transition:fly={{duration: 180, y: -10}} class="party-hat" src="img/anniversary/party-hat.svg" alt="party-hat">
                {/if}
            </div>
        {/if}
        <div class="username">{username}</div>
        <div class="account-type">
            {#if online}
                <span class="online">{service}</span>
            {:else}
                <span class="offline">{service}</span>
            {/if}
        </div>
        <div class="buttons">
            <button class="icon-button" type="button" on:click={loginWithRandomUsername}>
                <ToolTip text="Random username"/>

                <img class="icon" src="img/menu/account/icon-random.svg" alt="random username">
            </button>
            <button class="icon-button" disabled={inAccountManager} type="button"
                    on:click={() => openScreen("altmanager")}>
                <ToolTip text="Change account"/>

                <img class="icon" src="img/menu/icon-pen.svg" alt="change account">
            </button>
        </div>
    </div>

    {#if expanded}
        <div class="quick-switcher" transition:fade|global={{ duration: 140 }}>
            <!-- svelte-ignore a11y_autofocus -->
            <input type="text" autofocus class="account-search" placeholder="Search..." bind:value={searchQuery}>

            {#if accounts.length > 0}
                {#if renderedAccounts.length > 0}
                    <div class="account-list">
                        {#each renderedAccounts as a}
                            <div on:click={() => login(a)} class="account-item"
                                 transition:slide|global={{ duration: 140 }}
                                 class:active={a.username === username}>
                                <Avatar url={a.avatar}/>
                                <div class="username">{a.username}</div>
                                <div class="type">{a.type}</div>
                            </div>
                        {/each}
                    </div>
                {:else}
                    <div class="placeholder">No results</div>
                {/if}
            {:else}
                <div class="placeholder">Account list is empty</div>
            {/if}
        </div>
    {/if}
</div>

<style lang="scss">

  .account {
    width: 440px;
    position: relative;
    flex: 0 0 auto;

    &.expanded {
      .header {
        border-radius: 0;
        box-shadow: none;
        background-color: var(--sb-bg-raised);
      }
    }
  }

  .header {
    background-color: var(--sb-bg-secondary);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 2px 2px 0 var(--sb-shadow);
    padding: 10px 12px;
    align-items: center;
    display: grid;
    grid-template-areas:
        "a b c"
        "a d c";
    grid-template-columns: max-content minmax(0, 1fr) max-content;
    column-gap: 12px;
    cursor: pointer;
    transition: background-color 120ms ease-out, border-color 120ms ease-out;

    &:hover {
      background-color: var(--sb-bg-raised);
    }

    .avatar-wrapper {
      grid-area: a;
      position: relative;
      width: 58px;
      height: 58px;

      .avatar {
        height: 58px;
        width: 58px;
        border: 1px solid var(--sb-border);
        border-radius: 0;
        background-color: var(--sb-bg-inset);
        object-fit: cover;
        image-rendering: pixelated;
      }

      .party-hat {
        position: absolute;
        height: 84px;
        top: -48px;
        left: -28px;
        transform: rotate(-30deg);
        pointer-events: none;
      }
    }

    .username {
      font-family: var(--sb-font-display);
      letter-spacing: 0.02em;
      color: var(--sb-text);
      font-size: calc(20px * var(--sb-font-scale));
      grid-area: b;
      align-self: flex-end;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.2;
    }

    .account-type {
      font-family: var(--sb-font-mono);
      font-size: calc(15px * var(--sb-font-scale));
      grid-area: d;
      align-self: flex-start;

      .online {
        color: var(--sb-success);
      }

      .offline {
        color: var(--sb-text-muted);
      }
    }

    .buttons {
      grid-area: c;
      display: flex;
      column-gap: 8px;
      align-items: center;
    }

    .icon-button {
      background-color: var(--sb-accent);
      border: 1px solid var(--sb-border);
      border-radius: 0;
      box-shadow: 1px 1px 0 var(--sb-shadow);
      position: relative;
      height: 36px;
      width: 36px;
      padding: 0;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background-color 120ms ease-out, transform 120ms ease-out, opacity 120ms ease-out;

      .icon {
        width: 18px;
        height: 18px;
        display: block;
      }

      &:hover {
        background-color: color-mix(in srgb, var(--sb-accent) 84%, var(--sb-text));
      }

      &:active {
        transform: translate(1px, 1px);
        box-shadow: none;
      }

      &:disabled {
        pointer-events: none;
        opacity: .5;
      }
    }
  }

  .quick-switcher {
    position: absolute;
    z-index: 1000;
    width: 100%;
    border: 1px solid var(--sb-border);
    border-top: none;
    border-radius: 0;
    box-shadow: 3px 3px 0 var(--sb-shadow);
    background-color: var(--sb-bg-primary);
    overflow: hidden;

    .placeholder {
      font-family: var(--sb-font-mono);
      font-size: calc(15px * var(--sb-font-scale));
      color: var(--sb-text-muted);
      padding: 12px 14px;
    }

    .account-search {
      background-color: var(--sb-bg-inset);
      border: none;
      border-bottom: 1px solid var(--sb-border);
      border-radius: 0;
      color: var(--sb-text);
      font-family: var(--sb-font-mono);
      padding: 12px 12px 12px 50px;
      width: 100%;
      font-size: calc(17px * var(--sb-font-scale));
      outline: none;
      background-image: url("/img/menu/icon-search.svg"), linear-gradient(var(--sb-accent), var(--sb-accent));
      background-repeat: no-repeat;
      background-position: 13px center, left center;
      background-size: 18px 18px, 40px 100%;

      &::placeholder {
        color: var(--sb-text-muted);
      }

      &:focus {
        background-color: var(--sb-bg-raised);
        box-shadow: inset 0 -2px 0 var(--sb-accent);
      }
    }

    .account-list {
      max-height: 340px;
      overflow: auto;
    }

    .account-item {
      color: var(--sb-text-muted);
      font-family: var(--sb-font-mono);
      font-size: calc(14px * var(--sb-font-scale));
      padding: 9px 12px;
      transition: background-color 120ms ease-out, color 120ms ease-out;
      cursor: pointer;
      display: grid;
      grid-template-areas:
        "a b"
        "a c";
      grid-template-columns: max-content minmax(0, 1fr);
      column-gap: 10px;
      align-items: center;
      border-bottom: 1px solid var(--sb-border-subtle);

      &:last-child {
        border-bottom: none;
      }

      .username {
        grid-area: b;
        font-family: var(--sb-font-display);
        font-size: calc(17px * var(--sb-font-scale));
        color: var(--sb-text);
        transition: color 120ms ease-out;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 1.25;
      }

      .type {
        grid-area: c;
        font-size: calc(13px * var(--sb-font-scale));
        color: var(--sb-text-muted);
      }

      &:hover {
        background-color: var(--sb-bg-raised);
        color: var(--sb-text);
      }

      &.active {
        background-color: var(--sb-accent-soft);
        box-shadow: inset 3px 0 0 var(--sb-accent);

        .username {
          color: var(--sb-accent);
        }
      }
    }
  }
</style>
