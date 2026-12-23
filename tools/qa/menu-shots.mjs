/**
 * Menu / overlay screenshots for SystemBounce.
 *
 * Covers: title, multiplayer, alt manager (+ account quick switcher),
 * singleplayer, proxy manager, light + dark, and the disconnected overlay.
 *
 * The disconnected route is deliberately transparent so the native Minecraft
 * screen underneath stays visible; in the browser preview we inject a stand-in
 * native layer behind the page to demonstrate the overlay.
 *
 * Run `npm run preview:server` first, then `npm run qa:menus`.
 */
import {chromium} from "playwright-core";
import {BASE, CHROME, OUT} from "./_config.mjs";

const browser = await chromium.launch({executablePath: CHROME, headless: true});
const page = await browser.newPage({viewport: {width: 1600, height: 900}});
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const logs = [];

page.on("console", (m) => { if (m.type() === "error") logs.push("[err] " + m.text()); });
page.on("pageerror", (e) => logs.push("[pageerror] " + e.message));
page.on("response", (r) => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.url()}`); });

async function post(path, body) {
    await fetch(BASE + path, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body),
    });
}

async function mode(themeMode) {
    await post("/api/v1/preview/theme", {themeMode});
    await wait(500);
}

async function screen(name) {
    await post("/api/v1/preview/screen", {name});
    await wait(900);
}

async function shot(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path: `${OUT}/${name}.png`});
    console.log("shot", name);
}

await screen("title");
await mode("light");
await page.goto(BASE + "/#/title", {waitUntil: "domcontentloaded"});
await page.waitForFunction(() => location.hash.includes("title"), null, {timeout: 10000}).catch(() => {});
await wait(1600);
await shot("05-title-light");
await mode("dark");
await shot("06-title-dark");

await mode("light");
await screen("multiplayer");
await wait(900);
await shot("20-multiplayer-light");
await mode("dark");
await shot("24-multiplayer-dark");

await mode("light");
await screen("altmanager");
await wait(900);
await shot("21-altmanager-light");
await page.locator(".account .header").click().catch(() => {});
await wait(700);
await shot("29-account-switcher-light");
await page.keyboard.press("Escape").catch(() => {});
await setModeAndScreen("dark", "altmanager");
await wait(800);
await shot("25-altmanager-dark");

await setModeAndScreen("light", "singleplayer");
await wait(900);
await shot("22-singleplayer-light");
await mode("dark");
await shot("26-singleplayer-dark");

await setModeAndScreen("light", "proxymanager");
await wait(900);
await shot("23-proxymanager-light");

// Disconnected: native screen underneath + transparent theme overlay (account + reconnect bar).
await setModeAndScreen("light", "disconnected");
await wait(800);
await page.evaluate(() => {
    const native = document.createElement("div");
    native.id = "fake-native-screen";
    native.style.cssText = "position:fixed;inset:0;z-index:0;background:#3b2b20;color:#fff;" +
        "font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center;" +
        "gap:18px;text-align:center;";
    native.innerHTML =
        '<div style="font-size:22px">无法连接到服务器</div>' +
        '<div style="font-size:13px;opacity:.8">Connection refused: play.puremcvanilla.com</div>' +
        '<div style="display:flex;gap:12px;margin-top:14px">' +
        '<button style="font-size:14px;padding:8px 26px">重试</button>' +
        '<button style="font-size:14px;padding:8px 26px">返回</button></div>';
    document.body.insertBefore(native, document.body.firstChild);
});
await wait(500);
await shot("27-disconnected-overlay-light");
await mode("dark");
await wait(500);
await shot("28-disconnected-overlay-dark");

console.log("LOGS:", logs.length ? "\n" + logs.slice(0, 20).join("\n") : "NO console errors / failed requests");
await browser.close();

async function setModeAndScreen(themeMode, name) {
    await post("/api/v1/preview/theme", {themeMode});
    await post("/api/v1/preview/screen", {name});
    await wait(700);
}
