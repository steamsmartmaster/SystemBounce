<script lang="ts">
    export let title: string;
    export let message: string;
    export let severity: string;

    $: kind = (severity ?? "").toLowerCase();
    $: severityClass = kind === "success" || kind === "enabled"
        ? "is-success"
        : kind === "error" || kind === "disabled"
            ? "is-danger"
            : "is-info";
    $: isToggle = kind === "enabled" || kind === "disabled";
    $: iconFile = isToggle ? "toggle" : kind === "success" ? "success" : kind === "error" ? "error" : "info";
</script>

<div class="notification {severityClass}" class:is-toggle={isToggle}>
    <div class="icon" aria-hidden="true" style="--notification-icon: url('{new URL(`img/hud/notification/icon-${iconFile}.svg`, document.baseURI).href}');"></div>
    <div class="title">{title}</div>
    <div class="message">{message}</div>
</div>

<style lang="scss">
  .notification {
    position: relative;
    box-sizing: border-box;
    display: grid;
    grid-template-areas:
            "icon title"
            "icon message";
    grid-template-columns: 28px minmax(0, 1fr);
    column-gap: 8px;
    row-gap: 2px;
    align-items: center;
    width: 300px;
    max-width: 300px;
    padding: 8px 10px 8px 16px;
    background-color: var(--sb-comp-bg, var(--sb-hud-bg));
    border: 1px solid var(--sb-comp-border, var(--sb-border));
    border-radius: var(--sb-comp-radius, var(--sb-radius));
    color: var(--sb-comp-text, var(--sb-text));
    box-shadow: var(--sb-comp-inner, 0 0 0 0 transparent), 3px 3px 0 var(--sb-shadow);
  }

  .notification::before {
    content: "";
    position: absolute;
    left: 4px;
    top: 4px;
    bottom: 4px;
    width: 3px;
    background-color: var(--notification-accent);
  }

  .is-info {
    --notification-accent: var(--sb-comp-accent, var(--sb-accent));
  }

  .is-success {
    --notification-accent: var(--sb-success);
  }

  .is-danger {
    --notification-accent: var(--sb-danger);
  }

  .icon {
    grid-area: icon;
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    background-color: var(--notification-accent);
    border: 1px solid var(--sb-comp-border, var(--sb-border));
  }

  .icon::before {
    content: "";
    width: 16px;
    height: 16px;
    background-color: var(--sb-text-inverse);
    -webkit-mask: var(--notification-icon) center / contain no-repeat;
    mask: var(--notification-icon) center / contain no-repeat;
  }

  .is-toggle .icon::after {
    content: "";
    position: absolute;
    top: 50%;
    width: 5px;
    height: 5px;
    background-color: var(--sb-text-inverse);
    transform: translate(-50%, -50%);
  }

  .is-toggle.is-success .icon::after {
    left: 62%;
  }

  .is-toggle.is-danger .icon::after {
    left: 38%;
  }

  .title {
    grid-area: title;
    align-self: end;
    font-family: var(--sb-font-display);
    font-size: calc(12px * var(--sb-font-scale));
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    line-height: 1.2;
    color: var(--sb-comp-text, var(--sb-text));
    overflow-wrap: anywhere;
  }

  .message {
    grid-area: message;
    align-self: start;
    font-family: var(--sb-font-body);
    font-size: calc(12px * var(--sb-font-scale));
    line-height: 1.35;
    color: var(--sb-comp-text, var(--sb-text-muted));
    overflow-wrap: anywhere;
  }
</style>
