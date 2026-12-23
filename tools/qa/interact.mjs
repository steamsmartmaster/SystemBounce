import {chromium} from "playwright-core";
import {BASE, OUT, CHROME} from "./_config.mjs";
import fs from "node:fs";

const browser = await chromium.launch({executablePath: CHROME, headless: true});
const page = await browser.newPage({viewport: {width: 1600, height: 900}, deviceScaleFactor: 1});
const logs = [];
page.on("console", m => { if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`); });
page.on("pageerror", e => logs.push(`[pageerror] ${e.message}`));
page.on("response", r => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.request().method()} ${r.url()}`); });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const shot = async (name) => { await page.evaluate(() => document.fonts.ready); await page.screenshot({path: `${OUT}/${name}.png`}); console.log("shot", name); };
const api = async (path) => (await fetch(BASE + path)).json();
const state = () => page.evaluate(() => ({
  theme: document.documentElement.dataset.sbTheme,
  bg: getComputedStyle(document.documentElement).getPropertyValue("--sb-bg-primary").trim(),
  border: getComputedStyle(document.documentElement).getPropertyValue("--sb-border").trim(),
  accent: getComputedStyle(document.documentElement).getPropertyValue("--sb-accent").trim(),
  radius: getComputedStyle(document.documentElement).getPropertyValue("--sb-radius").trim(),
  fontScale: getComputedStyle(document.documentElement).getPropertyValue("--sb-font-scale").trim(),
  opacity: getComputedStyle(document.documentElement).getPropertyValue("--sb-hud-opacity").trim(),
  activeTab: document.querySelector(".tab-button.active")?.textContent?.trim(),
  hash: location.hash,
}));

// start clean
await fetch(BASE + "/api/v1/preview/screen", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({name: "clickgui"})});
await fetch(BASE + "/api/v1/preview/theme", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({themeMode: "light"})});
await page.goto(BASE + "/", {waitUntil: "domcontentloaded"});
await page.waitForFunction(() => location.hash.includes("clickgui"), null, {timeout: 10000}).catch(() => {});
await wait(1800);

console.log("initial", await state());

// ---- Theme tab ----
await page.locator(".tab-button", {hasText: "Theme"}).click();
await wait(900);
console.log("theme-tab", await state());
await shot("07-theme-light");

await page.locator(".mode-button", {hasText: /Dark/}).click();
await wait(700);
console.log("after-dark", await state());
await shot("08-theme-dark");

// custom accent
const accentRow = page.locator(".color-row", {hasText: "Accent"}).first();
await accentRow.locator(".hex-input").fill("#c0392b");
await accentRow.locator(".hex-input").press("Enter");
await wait(700);
const themeAfterAccent = await api("/api/v1/client/theme/systembounce");
console.log("after-accent", await state(), "server accent:", themeAfterAccent.settings.accent);

// font scale + radius + opacity
await page.locator(".seg-button", {hasText: "1.15×"}).click();
await wait(350);
await page.locator(".seg-button", {hasText: "4 px"}).click();
await wait(350);
const slider = page.locator(".slider");
await slider.evaluate((el) => { el.value = "60"; el.dispatchEvent(new Event("input", {bubbles: true})); el.dispatchEvent(new Event("change", {bubbles: true})); });
await wait(700);
console.log("after-custom", await state());
const themeAfterCustom = await api("/api/v1/client/theme/systembounce");
console.log("server settings:", JSON.stringify({themeMode: themeAfterCustom.settings.themeMode, accent: themeAfterCustom.settings.accent, fontScale: themeAfterCustom.settings.fontScale, componentRadius: themeAfterCustom.settings.componentRadius, hudOpacity: themeAfterCustom.settings.hudOpacity}));
await shot("09-theme-custom-dark");

// esc -> clickgui
await page.keyboard.press("Escape");
await wait(800);
console.log("after-esc", await state());
await shot("10-clickgui-custom-dark");

// reset via Theme tab UI
await page.locator(".tab-button", {hasText: "Theme"}).click();
await wait(700);
await page.locator(".ghost-button", {hasText: "Reset defaults"}).click();
await wait(250);
await page.locator(".ghost-button", {hasText: "Confirm reset"}).click();
await wait(900);
console.log("after-reset", await state());
await shot("11-theme-reset-light");
const themeAfterReset = await api("/api/v1/client/theme/systembounce");
console.log("server after reset:", JSON.stringify({themeMode: themeAfterReset.settings.themeMode, accent: themeAfterReset.settings.accent, fontScale: themeAfterReset.settings.fontScale, componentRadius: themeAfterReset.settings.componentRadius, hudOpacity: themeAfterReset.settings.hudOpacity}));

console.log(logs.length ? logs.slice(0, 40).join("\n") : "NO console errors / failed requests");
await browser.close();
