<script lang="ts">
    import {fly} from "svelte/transition";
    import {notification, type TNotification} from "./notification_store";
    import {onMount, tick} from "svelte";

    let current: TNotification | null = null;
    let pending: TNotification | null = null;
    let visible = false;
    let leaving = false;
    let mounted = false;
    let dismissTimeout: ReturnType<typeof setTimeout> | undefined;

    function showPending() {
        if (!mounted) {
            return;
        }

        current = pending;
        pending = null;
        leaving = false;
        visible = current !== null;
    }

    async function hideCurrent() {
        clearTimeout(dismissTimeout);
        if (leaving || !current) {
            return;
        }

        leaving = true;
        await tick();
        if (mounted) {
            visible = false;
        }
    }

    function scheduleDismiss() {
        if (!mounted || leaving || !visible || !current) {
            return;
        }

        dismissTimeout = setTimeout(hideCurrent, (current.delay ?? 3) * 1000);
    }

    onMount(() => {
        mounted = true;
        const unsubscribe = notification.subscribe((value) => {
            if (!value) {
                return;
            }

            pending = {...value};
            notification.set(null);

            if (current) {
                hideCurrent();
            } else {
                showPending();
            }
        });

        return () => {
            mounted = false;
            unsubscribe();
            clearTimeout(dismissTimeout);
        };
    });
</script>

<div class="notifications">
    {#if visible && current}
        <div class="notification"
             transition:fly|global={{duration: 180, y: -20}}
             on:introend={scheduleDismiss}
             on:outroend={showPending}>
            <div class="icon" class:error={current.error}>
                <img src="img/hud/notification/icon-info.svg" alt="info">
            </div>
            <div class="title">{current.title}</div>
            <div class="message">{current.message}</div>
        </div>
    {/if}
</div>

<style lang="scss">
  .notifications {
    position: relative;
    min-width: 380px;
  }

  .notification {
    position: relative;
    width: 100%;
    z-index: 1001;
    box-sizing: border-box;
    background-color: var(--sb-bg-raised);
    border: 1px solid var(--sb-border);
    border-radius: 0;
    box-shadow: 3px 3px 0 var(--sb-shadow);
    display: grid;
    grid-template-areas:
        "a b"
        "a c";
    grid-template-columns: max-content minmax(0, 1fr);
    align-items: center;
    overflow: hidden;
    padding: 9px 12px 9px 9px;
    column-gap: 12px;

    .title, .message {
      overflow-wrap: anywhere;
    }

    .title {
      color: var(--sb-text);
      font-family: var(--sb-font-display);
      font-size: calc(17px * var(--sb-font-scale));
      letter-spacing: 0.04em;
      text-transform: uppercase;
      grid-area: b;
      align-self: end;
      line-height: 1.2;
    }

    .message {
      color: var(--sb-text-muted);
      font-family: var(--sb-font-mono);
      font-size: calc(15px * var(--sb-font-scale));
      grid-area: c;
      align-self: start;
      line-height: 1.3;
    }

    .icon {
      grid-area: a;
      height: 48px;
      width: 48px;
      background-color: var(--sb-accent);
      border: 1px solid var(--sb-border);
      display: flex;
      align-items: center;
      justify-content: center;

      img {
        width: 24px;
        height: 24px;
      }

      &.error {
        background-color: var(--sb-danger);
      }
    }
  }
</style>
