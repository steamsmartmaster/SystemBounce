import {chromium} from "playwright-core";
import {BASE, OUT, CHROME} from "./_config.mjs";
import fs from "node:fs";


const browser = await chromium.launch({executablePath: CHROME, headless: true});
const page = await browser.newPage({viewport: {width: 1600, height: 900}, deviceScaleFactor: 1});
const logs = [];
page.on("console", m => { if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`); });
page.on("pageerror", e => logs.push(`[pageerror] ${e.message}`));
page.on("requestfailed", r => logs.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`));
page.on("response", r => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.request().method()} ${r.url()}`); });

async function api(path, body, method = "POST") {
    const res = await fetch(BASE + path, {
        method,
        headers: {"Content-Type": "application/json"},
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    return res.text();
}

const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function screen(name) {
    await api("/api/v1/preview/screen", {name});
    await page.waitForFunction((n) => location.hash.includes(n), name, {timeout: 8000}).catch(() => {});
    await wait(700);
}
async function mode(m) {
    await api("/api/v1/preview/theme", {themeMode: m});
    await wait(500);
}
async function shot(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path: `${OUT}/${name}.png`});
    console.log("shot", name);
}

// In the real client the page sits in a transparent CEF window above the game.
// Simulate the native world behind the overlay so the HUD screenshots prove the
// HUD route stays transparent (a painted html/body background would hide it).
async function injectWorld() {
    await page.evaluate(() => {
        if (document.getElementById("qa-world")) return;
        const world = document.createElement("div");
        world.id = "qa-world";
        world.style.cssText =
            "position:fixed;inset:0;z-index:0;background:linear-gradient(#6ea8ff 0%,#b9d8ff 52%,#cfe4ff 56%,#6e9d43 56%,#4f7a2d 100%);";
        world.innerHTML =
            '<div style="position:absolute;left:88%;top:7%;width:74px;height:74px;border-radius:50%;background:#fff4b8;box-shadow:0 0 0 6px #fff4b855"></div>' +
            '<div style="position:absolute;left:12%;top:12%;width:170px;height:34px;background:#ffffffcc;box-shadow:36px -16px 0 8px #ffffffcc"></div>' +
            '<div style="position:absolute;left:0;right:0;bottom:0;height:44%;background:url(/preview-assets/world.png) repeat;background-size:64px 64px;image-rendering:pixelated;border-top:2px solid #3f6324"></div>';
        document.body.insertBefore(world, document.body.firstChild);
    });
}

// Reset mock state before the browser connects.
await api("/api/v1/preview/screen", {name: "clickgui"});
await api("/api/v1/preview/theme", {themeMode: "light"});

await page.goto(BASE + "/", {waitUntil: "domcontentloaded"});
await page.waitForFunction(() => location.hash.includes("clickgui"), null, {timeout: 10000}).catch(() => {});
await wait(1800);
await shot("01-clickgui-light");
await mode("dark");
await shot("02-clickgui-dark");

await mode("light");
await screen("hud");
await injectWorld();
await wait(1400);
await shot("03-hud-light");
await mode("dark");
await wait(400);
await shot("04-hud-dark");

// Regression guard for the real-client bug where a painted html/body background
// hid the game world, the native pause/chat screens and the disconnected screen.
const hudBg = await page.evaluate(() => ({
    hash: location.hash,
    html: getComputedStyle(document.documentElement).backgroundColor,
    body: getComputedStyle(document.body).backgroundColor,
    app: getComputedStyle(document.getElementById("app")).backgroundColor,
    worldVisible: !!document.getElementById("qa-world"),
}));
console.log("hud transparency", JSON.stringify(hudBg));
const transparent = (c) => c === "rgba(0, 0, 0, 0)" || c === "transparent";
if (!transparent(hudBg.html) || !transparent(hudBg.body) || !transparent(hudBg.app)) {
    logs.push("HUD route paints an opaque root background: " + JSON.stringify(hudBg));
}
await page.evaluate(() => document.getElementById("qa-world")?.remove());

await mode("light");
await screen("title");
await wait(900);
await shot("05-title-light");
await mode("dark");
await shot("06-title-dark");

console.log(logs.length ? logs.slice(0, 40).join("\n") : "NO console errors / failed requests");
console.log("hash:", await page.evaluate(() => location.hash));
await browser.close();
