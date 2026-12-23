import "./app.scss";
import App from "./App.svelte";
import {mount} from "svelte";
import {applyTheme, DEFAULT_THEME_SETTINGS, resolveThemeMode} from "./theme/theme_config";

// Apply the complete token set before the first Svelte render. The tiny inline
// block in index.html only covers the time before this bundle executes.
applyTheme(DEFAULT_THEME_SETTINGS, resolveThemeMode(DEFAULT_THEME_SETTINGS.themeMode));

const target = document.getElementById("app");
if (!target) {
    throw new Error("Unable to mount app: #app element not found");
}

const app = mount(App, {
    target
});

export default app;
