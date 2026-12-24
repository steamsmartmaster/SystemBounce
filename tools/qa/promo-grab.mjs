// Promo capture: renders every HUD component on its own against a transparent
// page, one PNG per component, for the key-art covers (`tools/make_promo.py`).
//
//   node tools/qa/promo-grab.mjs [--out <dir>] [--mode light|dark] [--dpr 2] [--only a,b]
//
// Needs the preview server (`node tools/preview-server.mjs`, port 4173) and a
// built `dist/`. Captures are raw screenshots (transparent page, transparent
// panel corners); run `python tools/qa/promo-flatten.py` afterwards to put the
// components on a clean white mat so scaling never produces a dark halo.
import {chromium} from "playwright-core";
import {BASE, CHROME} from "./_config.mjs";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = arg("out", path.join(REPO, "_qa", "promo"));
const MODE = arg("mode", "light");
const DPR = Number(arg("dpr", "2"));
const THEME = "systembounce";
fs.mkdirSync(OUT, {recursive: true});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function apiJSON(method, p, body) {
    const res = await fetch(BASE + "/api/v1" + p, {
        method,
        headers: {"Content-Type": "application/json"},
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    try { return JSON.parse(text); } catch { return text; }
}
async function preview(body) {
    const res = await fetch(BASE + "/api/v1/preview/component", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body),
    });
    return res.text();
}

// Capture order: the big panels first, the tiny ones last (the preview screen
// can stall when a 1-glyph component is re-mounted after a long capture run).
const ALL = [
    "Inventory", "ArrayList", "TargetHud", "KeyBinds", "TabGui", "Scoreboard",
    "InventoryStatistics", "CraftingInventory", "Effects", "Minimap", "Hotbar",
    "ArmorItems", "ClosedCaptions", "EnderChestInventory", "Image", "Watermark",
    "Text", "BlockCounter", "Taco", "Notifications", "Keystrokes",
];
const WANTED = (arg("only", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
const LIST = WANTED.length ? WANTED : ALL;

// The preview endpoint only applies settings.alignment when it differs from
// the previous value (directionally compared), so alternate a 1px offset
// between shots; the shift is absorbed by the 8px crop padding.
let offsetFlip = 0;
const nextSolo = () => {
    offsetFlip ^= 1;
    return {horizontalAlignment: "CenterTranslated", verticalAlignment: "Center", horizontalOffset: offsetFlip, verticalOffset: offsetFlip};
};

// Notifications and Keystrokes only render transient live events the preview
// mock cannot route to a solo placement.
const SKIP = new Set((arg("skip", "") || "Notifications,Keystrokes").split(",").map((x) => x.trim()).filter(Boolean));

// Promo tweaks per component (flat settings keys accepted by the preview).
const TWEAK = {
    // the HoldProgress slot is invisible without a real hold; on an
    // isolated promo capture it only adds two flat grey bars, so drop it.
    Hotbar: {backgroundOpacity: 70, disableHoldProgress: true},
};

// Wait until the solo component is settled AND actually painted inside its
// box, then screenshot only that box on a transparent page.
async function grabSolo(pg, pad = 8, skipsEmpty = false, name = "comp") {
    await pg.evaluate(() => {
        if (document.getElementById("promo-isolate")) return;
        const style = document.createElement("style");
        style.id = "promo-isolate";
        // Only the page shell goes transparent: component roots keep their own
        // panel colour, so the PNG carries the real panel on a clear backdrop.
        style.textContent = `html, body, #app, main { background: transparent !important; }
            /* box-shadow bursts on the HUD root still paint in screenshot
               captures; disable them so the capture is just the panel. */
            .draggable-element, .draggable-element * { box-shadow: none !important; transition: none !important; animation: none !important; }`;
        document.head.appendChild(style);
    });
    let lastBox = null;
    for (let attempt = 0; attempt < 8; attempt++) {
        await sleep(attempt === 0 ? 250 : 450);
        const rect = await pg.evaluate(() => {
            const els = [...document.querySelectorAll(".draggable-element .contained-element")];
            let best = null;
            for (const el of els) {
                // Prefer the painted component (the sliding fly-in container has
                // no children); fall back to the contained box for layout-only.
                const child = el.firstElementChild;
                const target = child && child.getBoundingClientRect().width > 4 ? child : el;
                const r = target.getBoundingClientRect();
                if (r.width < 4 || r.height < 4) continue;
                if (!best || r.width * r.height > best.w * best.h) best = {x: r.x, y: r.y, w: r.width, h: r.height};
            }
            return best;
        });
        if (rect && lastBox && Math.abs(rect.x - lastBox.x) > 2 && (rect.x > lastBox.x + 20 || rect.x < lastBox.x - 20)) {
            // layout settled (component mounted and translated into place)
        }
        lastBox = rect;
        if (!rect) { if (skipsEmpty) return {empty: true}; continue; }
        const x = Math.max(0, Math.floor(rect.x));
        const y = Math.max(0, Math.floor(rect.y));
        const x2 = Math.min(1600, Math.ceil(rect.x + rect.w));
        const y2 = Math.min(903, Math.ceil(rect.y + rect.h));
        if (x2 - x < 8 || y2 - y < 8) { if (skipsEmpty) return {empty: true}; continue; }
        // The first x2-x<8 check above is the DOM box; log what we clip so a
        // stale/offscreen box is visible in the run log.
        if (process.env.DEBUG_GRAB) console.log("grab box", JSON.stringify(rect), "clip", x, y, x2, y2);
        const clip = {x, y, width: x2 - x, height: y2 - y};
        const buf = await pg.screenshot({clip, omitBackground: true, animations: "disabled"});
        // Visible component: meaningful opaque ink in the capture.
        const ink = await pg.evaluate(async (b64) => {
            const img = new Image();
            img.src = "data:image/png;base64," + b64;
            await img.decode();
            const c = document.createElement("canvas");
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext("2d");
            g.drawImage(img, 0, 0);
            const d = g.getImageData(0, 0, c.width, c.height).data;
            let n = 0;
            for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 20) n++;
            return n / (c.width * c.height);
        }, buf.toString("base64")).catch(() => 0);
        if (process.env.DEBUG_GRAB) { console.log("ink", ink, "attempt", attempt, "clip", JSON.stringify(clip), "parity", JSON.stringify(rect), await pg.evaluate(() => { const r = document.querySelector(".draggable-element .contained-element")?.getBoundingClientRect(); return r ? {x:r.x,y:r.y,w:r.width,h:r.height} : null; }), "counter", JSON.stringify(await pg.evaluate(() => { const c = document.querySelector(".counter"); if (!c) return null; const r = c.getBoundingClientRect(); const cs = getComputedStyle(c); return {x:r.x,y:r.y,w:r.width,h:r.height, bg:cs.backgroundColor, op:cs.opacity, vis:cs.visibility, anim:cs.animationName, tr:cs.transform, txt:c.innerText.slice(0,20)}; }))); if (process.env.DEBUG_GRAB_DIR) fs.writeFileSync(path.join(process.env.DEBUG_GRAB_DIR, `dbg-${name}-${attempt}.png`), buf); }
        if (ink >= 0.02) return {buf, clip, box: rect};
    }
    return null;
}

await apiJSON("POST", "/preview/theme", {themeMode: MODE});
const browser = await chromium.launch({executablePath: CHROME, headless: true});
const page = await browser.newPage({viewport: {width: 1600, height: 900}, deviceScaleFactor: DPR});
await page.setViewportSize({width: 1600, height: 904});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await apiJSON("POST", "/preview/screen", {name: "hud"});
await page.goto(BASE + "/", {waitUntil: "domcontentloaded"});
await page.waitForFunction(() => location.hash.includes("hud"), null, {timeout: 10000}).catch(() => {});
await sleep(1600);

// Disable everything through the preview endpoint first.
const state0 = await apiJSON("GET", "/preview/state");
for (const c of state0.components ?? []) {
    await preview({id: c.id ?? c.name, enabled: false});
}
await sleep(500);

const manifest = [];
const ONLY = new Set((process.env.ONLY ?? "").split(",").filter(Boolean));
for (const name of LIST) {
    if (ONLY.size && !ONLY.has(name)) { continue; }
    const comp = (state0.components ?? []).find((c) => c.name === name);
    if (!comp) {
        console.log("missing", name);
        continue;
    }
    if (SKIP.has(name)) {
        console.log("skip (needs live event data)", name);
        continue;
    }
    const patch = {enabled: true, settings: {alignment: nextSolo(), ...(TWEAK[name] ?? {})}};
    await preview({id: comp.id, ...patch});
    // The preview server pushes blockCountChange every 2400ms; wait past one
    // tick so BlockCounter has a count to render before the capture.
    await sleep(name === "Minimap" ? 1400 : name === "BlockCounter" ? 3200 : 900);
    const shot = await grabSolo(page, 8, true, name);
    if (!shot || shot.empty) {
        console.log("EMPTY capture for", name);
        await preview({id: comp.id, enabled: false});
        continue;
    }
    const file = `${MODE}-${name}.png`;
    fs.writeFileSync(path.join(OUT, file), shot.buf);
    manifest.push({name, file, ...shot.clip, box: shot.box});
    console.log("shot", file, JSON.stringify(shot.clip));
    await preview({id: comp.id, enabled: false});
    await page.evaluate(() => document.getElementById("promo-isolate")?.remove());
    await sleep(300);
}

fs.writeFileSync(path.join(OUT, `manifest-${MODE}.json`), JSON.stringify(manifest, null, 2));
console.log(errors.length ? errors.join("\n") : "NO page errors");
await browser.close();
