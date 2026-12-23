import {chromium} from "playwright-core";
import {BASE, OUT, CHROME} from "./_config.mjs";
import fs from "node:fs";

const browser = await chromium.launch({executablePath: CHROME, headless: true});
const page = await browser.newPage({viewport: {width: 1600, height: 900}, deviceScaleFactor: 1});
const logs = [];
page.on("console", m => { if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`); });
page.on("pageerror", e => logs.push(`[pageerror] ${e.message}\n${(e.stack || "").split("\n").slice(0,4).join("\n")}`));
page.on("response", r => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.request().method()} ${r.url()}`); });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const shot = async (name) => { await page.evaluate(() => document.fonts.ready); await page.screenshot({path: `${OUT}/${name}.png`}); console.log("shot", name); };
async function api(path, body, method = "GET") {
    const res = await fetch(BASE + path, {method, headers: {"Content-Type": "application/json"}, body: body === undefined ? undefined : JSON.stringify(body)});
    return res.text();
}
const state = async () => JSON.parse(await api("/api/v1/preview/state"));
const themeState = async () => { const s = await state(); return s.theme.settings; };
const draggableInfo = () => page.evaluate(() => [...document.querySelectorAll(".draggable-element")].map((d, i) => ({
    i,
    label: d.querySelector(".remove-component > span")?.textContent?.trim() ?? "?",
    style: d.querySelector(".contained-element")?.getAttribute("style") ?? "",
    collapsed: !d.querySelector(".nested-settings"),
})));
async function openHudEditor() {
    await page.locator(".tab-button", {hasText: "HUD Editor"}).click();
    await wait(1000);
}
async function indexOf(label) {
    const list = await draggableInfo();
    return list.find((x) => x.label === label);
}

await api("/api/v1/preview/screen", {name: "clickgui"}, "POST");
await page.goto(BASE + "/", {waitUntil: "domcontentloaded"});
await page.waitForFunction(() => location.hash.includes("clickgui"), null, {timeout: 10000}).catch(() => {});
await wait(1500);
await openHudEditor();
await page.evaluate(() => document.fonts.ready);
await wait(400);
await shot("14-hud-editor-fixed");

let info = await draggableInfo();
console.log("initial", JSON.stringify({count: info.length, labels: info.map(x => x.label), allCollapsed: info.every(x => x.collapsed)}));

// --- add Keystrokes -------------------------------------------------------
await page.locator(".button-toggle-drawer").click();
await wait(500);
await page.locator(".drawer-hud-component", {hasText: "Keystrokes"}).click();
await wait(900);
let s = await state();
const ksEntry = s.components.find(c => c.name === "Keystrokes");
console.log("after add", JSON.stringify({count: s.components.length, keystrokesEnabled: ksEntry?.settings?.enabled, domCount: (await draggableInfo()).length}));
info = await draggableInfo();
const ksIndex = (await indexOf("Keystrokes"))?.i;
console.log("keystrokes index", ksIndex, "labels", JSON.stringify(info.map(x => x.label)));
let ks = page.locator(".draggable-element").nth(ksIndex);
// The preview puts Effects in the same bottom-left corner; drag the freshly
// added Keystrokes widget to the empty centre before opening its popover.
const ksBox = await ks.boundingBox();
console.log("keystrokes box", JSON.stringify(ksBox));
if (ksBox) {
    const cx = ksBox.x + ksBox.width / 2, cy = ksBox.y + ksBox.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await wait(60);
    for (let i = 1; i <= 8; i++) {
        await page.mouse.move(cx + (1000 - cx) * i / 8, cy + (380 - cy) * i / 8);
        await wait(25);
    }
    await wait(120);
    await page.mouse.up();
    await wait(700);
}
info = await draggableInfo();
ks = page.locator(".draggable-element").nth((await indexOf("Keystrokes"))?.i);
await ks.locator(".arrow").click();
await wait(400);
const labels = await ks.locator(".nested-settings .setting > .name").allTextContents();
console.log("keystrokes settings labels", JSON.stringify(labels));
const ksInfo = await ks.evaluate((d) => ({
    rootStyle: d.querySelector(".keystrokes")?.getAttribute("style") ?? "",
    rootTag: d.querySelector(".keystrokes")?.className ?? "",
}));
console.log("ks root", JSON.stringify(ksInfo));
await shot("15-keystrokes-expanded");

// --- override Background --------------------------------------------------
async function colorInput(settingLabel) {
    const row = ks.locator(".nested-settings .setting").filter({has: page.locator(".name", {hasText: new RegExp(`^${settingLabel}$`)})});
    return row.locator("input.value");
}
await (await colorInput("Background")).fill("#ffd24a");
await wait(1000);
const afterBg = await ks.evaluate((d) => {
    const root = d.querySelector(".keystrokes");
    const cs = root ? getComputedStyle(root) : null;
    return {style: root?.getAttribute("style") ?? "", bg: cs?.backgroundColor ?? "", border: cs?.borderTopColor ?? "", borderWidth: cs?.borderTopWidth ?? ""};
});
s = await state();
const ksState = s.components.find(c => c.name === "Keystrokes");
console.log("after bg override", JSON.stringify({afterBg, state: ksState?.settings}));
await shot("16-keystrokes-bg-override");

// --- switch to dark theme, verify override survives ------------------------
await page.locator(".tab-button", {hasText: "Theme"}).click();
await wait(700);
// Theme tab segmented buttons show "Light" / "Dark" / "Auto"; click the button labelled Dark.
await page.locator(".mode-button", {hasText: "Dark"}).click();
await wait(900);
console.log("dark vars", JSON.stringify(await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-sb-theme"),
    bg: getComputedStyle(document.documentElement).getPropertyValue("--sb-bg-primary").trim(),
    border: getComputedStyle(document.documentElement).getPropertyValue("--sb-border").trim(),
}))));
await openHudEditor();
info = await draggableInfo();
const ksItem = info.find(x => x.label === "Keystrokes");
ks = page.locator(".draggable-element").nth(ksItem.i);
// The settings popover remembers its expanded state per component across tab
// switches, so only open it when it is currently collapsed.
if (ksItem.collapsed) {
    await ks.locator(".arrow").click();
    await wait(500);
}
const readKs = () => ks.evaluate((d) => {
    const root = d.querySelector(".keystrokes");
    const cs = root ? getComputedStyle(root) : null;
    return {style: root?.getAttribute("style") ?? "", bg: cs?.backgroundColor ?? "", border: cs?.borderTopColor ?? "", borderWidth: cs?.borderTopWidth ?? "", color: cs?.color ?? ""};
});
const darkBg = await readKs();
let bgVal = await (await colorInput("Background")).inputValue();
const borderVal = await (await colorInput("Border")).inputValue();
console.log("dark after switch (bg override kept, border follows dark token)", JSON.stringify({darkBg, bgVal, borderVal}));
await shot("17-keystrokes-dark-override");

// --- override Border as well, then switch back to light ---------------------
await (await colorInput("Border")).fill("#ff0000");
await wait(900);
const darkBorderOverride = await readKs();
await page.locator(".tab-button", {hasText: "Theme"}).click();
await wait(700);
await page.locator(".mode-button", {hasText: "Light"}).click();
await wait(900);
await openHudEditor();
info = await draggableInfo();
ks = page.locator(".draggable-element").nth(info.find(x => x.label === "Keystrokes").i);
if (info.find(x => x.label === "Keystrokes").collapsed) {
    await ks.locator(".arrow").click();
    await wait(500);
}
const lightOverrides = await readKs();
console.log("light after switch (both overrides kept over light tokens)", JSON.stringify({darkBorderOverride, lightOverrides, lightVars: await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-sb-theme"),
    bg: getComputedStyle(document.documentElement).getPropertyValue("--sb-bg-primary").trim(),
    border: getComputedStyle(document.documentElement).getPropertyValue("--sb-border").trim(),
}))}));
await shot("18-keystrokes-light-overrides");

// --- reset both overrides to transparent -> follows light theme again ------
await (await colorInput("Background")).fill("#00000000");
await wait(700);
await (await colorInput("Border")).fill("#00000000");
await wait(900);
const resetVars = await readKs();
console.log("after overrides reset (follows light tokens)", JSON.stringify(resetVars));
await shot("19-keystrokes-overrides-reset");

// --- remove component ------------------------------------------------------
await ks.locator('button[title="Remove component"]').click();
await wait(900);
s = await state();
info = await draggableInfo();
const ksAfter = s.components.find(c => c.name === "Keystrokes");
console.log("after remove", JSON.stringify({count: s.components.length, keystrokesEnabled: ksAfter?.settings?.enabled, domCount: info.length, labels: info.map(x => x.label)}));

// --- drag + snap -----------------------------------------------------------
const before = s.components.find(c => c.name === "BlockCounter")?.settings?.alignment;
const bcIndex = (await indexOf("Block Counter"))?.i;
const bc = page.locator(".draggable-element").nth(bcIndex);
const box = await bc.boundingBox();
console.log("blockcounter box", JSON.stringify(box), "alignment before", JSON.stringify(before));
if (box) {
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await wait(80);
    for (let i = 1; i <= 8; i++) {
        await page.mouse.move(cx - i * 10, cy + i * 7);
        await wait(25);
    }
    await page.screenshot({path: `${OUT}/19-dragging.png`});
    await wait(150);
    await page.mouse.up();
    await wait(900);
}
s = await state();
const after = s.components.find(c => c.name === "BlockCounter")?.settings?.alignment;
const styleAfter = await page.locator(".draggable-element").nth((await indexOf("Block Counter"))?.i).evaluate((d) => d.getAttribute("style"));
console.log("after drag", JSON.stringify({before, after, styleAfter}));
await shot("20-after-drag");

console.log("LOGS:", logs.length ? "\n" + logs.slice(0, 30).join("\n") : "NO console errors / failed requests");
await browser.close();
