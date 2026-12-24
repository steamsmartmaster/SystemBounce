#!/usr/bin/env node
/**
 * SystemBounce preview server
 * ===========================
 * Serves the production build (`dist/`) together with a small, stateful mock
 * of the LiquidBounce REST + WebSocket API so the theme can be reviewed in a
 * plain browser without launching Minecraft.
 *
 *   npm run build
 *   node tools/preview-server.mjs            # http://127.0.0.1:4173
 *   PORT=5000 node tools/preview-server.mjs
 *
 * This file is a development / QA aid only. It is not part of `dist/` and is
 * never loaded by LiquidBounce. Everything it returns is fabricated preview
 * data; the theme itself only talks to the real endpoints.
 *
 * Preview control (used by the QA screenshot script):
 *   GET  /api/v1/preview/state
 *   POST /api/v1/preview/screen  { name: "clickgui" | "hud" | "title" | ... }
 *   POST /api/v1/preview/theme   { themeMode?: "auto"|"light"|"dark", ... }
 *   POST /api/v1/preview/component { id, settings?: {...}, enabled?: boolean }
 *
 * No dependencies beyond Node's standard library.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const PUBLIC = path.join(ROOT, "public");
const PREVIEW_ASSETS = path.join(ROOT, "tools", "preview-assets");
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";
const API = "/api/v1";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const clone = (value) => JSON.parse(JSON.stringify(value));
const camel = (value) => value.charAt(0).toLowerCase() + value.slice(1);

const metadata = readJson(path.join(PUBLIC, "metadata.json"));
const THEME_ID = metadata.id;

// 64×64 pixel-art preview icons. Real LiquidBounce returns base64 PNGs for server
// and world icons, so the mock does the same (keeps the UI's data: URL path intact).
const SERVER_ICON = fs.readFileSync(path.join(PREVIEW_ASSETS, "server.png")).toString("base64");
const WORLD_ICON = fs.readFileSync(path.join(PREVIEW_ASSETS, "world.png")).toString("base64");

// ---------------------------------------------------------------------------
// Theme settings (mirrors the `Systembounce` value group under `HUD` > `Themes`)
// ---------------------------------------------------------------------------

const THEME_VALUE_BY_CAMEL = new Map(metadata.values.map((value) => [camel(value.name), value]));
const THEME_VALUE_BY_LOWER = new Map(metadata.values.map((value) => [value.name.toLowerCase(), camel(value.name)]));
const THEME_COLOR_KEYS = new Set(["lightBackground", "lightBorder", "darkBackground", "darkBorder", "accent"]);

const themeStored = Object.fromEntries(metadata.values.map((value) => [camel(value.name), value.value]));

function themeSettings() {
    const out = {};
    for (const [key, value] of Object.entries(themeStored)) {
        out[key] = THEME_COLOR_KEYS.has(key) ? value >>> 0 : value;
    }
    return out;
}

function themeLeaves() {
    return metadata.values.map((value) => {
        const key = camel(value.name);
        const leaf = { name: value.name, valueType: value.type, value: themeStored[key] };
        if (value.type === "CHOOSE") {
            leaf.choices = [...value.choices];
        } else if (value.type === "INT" || value.type === "FLOAT") {
            // The backend serializes Kotlin ranges as {from,to}; metadata.json uses {min,max}.
            leaf.range = { from: value.range.min, to: value.range.max };
            leaf.suffix = value.suffix ?? "";
        }
        if (THEME_COLOR_KEYS.has(key)) {
            // Java's Color4b reads a signed 32-bit int; Svelte gets the unsigned form.
            leaf.value = themeStored[key] | 0;
        }
        return leaf;
    });
}

function hudSettingsTree() {
    return {
        name: "HUD",
        value: [
            {
                name: "Themes",
                value: [{ name: "Systembounce", value: themeLeaves() }],
            },
            { name: "SpaceSeperatedNames", valueType: "BOOLEAN", value: true },
            { name: "Snapping", valueType: "CONFIGURABLE", value: [] },
        ],
    };
}

function applyHudSettings(body) {
    const groups = Array.isArray(body?.value) ? body.value : [];
    const themes = groups.find((group) => String(group?.name ?? "").toLowerCase() === "themes");
    for (const group of themes?.value ?? []) {
        for (const leaf of group?.value ?? []) {
            const key = THEME_VALUE_BY_LOWER.get(String(leaf?.name ?? "").toLowerCase());
            if (!key) continue;
            themeStored[key] = THEME_COLOR_KEYS.has(key) ? leaf.value >>> 0 : leaf.value;
        }
        // Persisted theme values become the defaults for the next run too.
        for (const entry of metadata.values) {
            const key = camel(entry.name);
            entry.value = THEME_COLOR_KEYS.has(key) ? themeStored[key] : themeStored[key];
        }
    }
    for (const name of metadata.values.map((value) => value.name)) {
        broadcast("valueChanged", { value: { name } });
    }
}

// ---------------------------------------------------------------------------
// Components: component JSON `values` -> LiquidBounce setting tree and back
// ---------------------------------------------------------------------------

function toTree(value) {
    switch (value.type) {
        case "CONFIGURABLE":
            return {
                name: value.name,
                valueType: "CONFIGURABLE",
                value: (value.values ?? []).map(toTree),
            };
        case "TOGGLEABLE": {
            const children = value.values ?? [];
            return {
                name: value.name,
                valueType: "TOGGLEABLE",
                value: [
                    { name: "Enabled", valueType: "BOOLEAN", value: Boolean(value.value ?? true) },
                    ...children.map(toTree),
                ],
            };
        }
        case "CHOICE": {
            const choices = {};
            for (const choice of value.choices ?? []) {
                const item = typeof choice === "string" ? { name: choice, values: [] } : choice;
                choices[item.name] = { name: item.name, value: (item.values ?? []).map(toTree) };
            }
            return { name: value.name, valueType: "CHOICE", value: value.value, choices };
        }
        case "MULTI_CHOOSE":
            return {
                name: value.name,
                valueType: "MULTI_CHOOSE",
                value: [...(value.value ?? [])],
                choices: [...(value.choices ?? [])],
                canBeNone: value.canBeNone ?? true,
                isOrderSensitive: value.isOrderSensitive ?? false,
            };
        case "INT":
        case "FLOAT":
            return {
                name: value.name,
                valueType: value.type,
                value: value.value,
                // The frontend Range type is {from,to}; component JSON uses {min,max}.
                range: { from: value.range?.min ?? 0, to: value.range?.max ?? 100 },
                suffix: value.suffix ?? "",
            };
        default: {
            const { type, ...rest } = value;
            return { ...rest, valueType: type };
        }
    }
}

function flatten(nodes) {
    const out = {};
    for (const node of nodes ?? []) {
        const key = camel(node.name);
        if (node.valueType === "CONFIGURABLE") {
            out[key] = flatten(node.value);
        } else if (node.valueType === "TOGGLEABLE") {
            const list = node.value ?? [];
            const hasEnabled = list[0]?.name === "Enabled";
            out[key] = {
                enabled: hasEnabled ? Boolean(list[0].value) : true,
                ...flatten(hasEnabled ? list.slice(1) : list),
            };
        } else if (node.valueType === "CHOICE") {
            out[key] = node.value ?? node.active;
        } else if (node.valueType === "MULTI_CHOOSE") {
            out[key] = [...(node.value ?? [])];
        } else {
            out[key] = node.value;
        }
    }
    return out;
}

const PREVIEW_ENABLED = [
    "Watermark", "ArrayList", "TargetHud", "ArmorItems", "Minimap", "BlockCounter",
    "Hotbar", "Inventory", "Text", "Image", "Notifications", "Scoreboard",
    "Effects", "KeyBinds", "ClosedCaptions",
];

// Layout tuned for a 1600x900 HUD preview: left column = brand/identity,
// right column = live data, centre = target + combat stack.
const PREVIEW_ALIGN = {
    Watermark: { horizontalAlignment: "Left", verticalAlignment: "Top", horizontalOffset: 15, verticalOffset: 14 },
    ArrayList: { horizontalAlignment: "Right", verticalAlignment: "Top", horizontalOffset: 15, verticalOffset: 14 },
    Image: { horizontalAlignment: "Left", verticalAlignment: "Top", horizontalOffset: 15, verticalOffset: 70 },
    KeyBinds: { horizontalAlignment: "Left", verticalAlignment: "Top", horizontalOffset: 15, verticalOffset: 172 },
    Scoreboard: { horizontalAlignment: "Left", verticalAlignment: "Bottom", horizontalOffset: 15, verticalOffset: 140 },
    Text: { horizontalAlignment: "CenterTranslated", verticalAlignment: "Top", horizontalOffset: 0, verticalOffset: 14 },
    TargetHud: { horizontalAlignment: "CenterTranslated", verticalAlignment: "Top", horizontalOffset: 0, verticalOffset: 70 },
    Minimap: { horizontalAlignment: "Right", verticalAlignment: "Top", horizontalOffset: 15, verticalOffset: 300 },
    Notifications: { horizontalAlignment: "Right", verticalAlignment: "Bottom", horizontalOffset: 15, verticalOffset: 15 },
    Inventory: { horizontalAlignment: "Right", verticalAlignment: "Bottom", horizontalOffset: 15, verticalOffset: 200 },
    Effects: { horizontalAlignment: "Left", verticalAlignment: "Bottom", horizontalOffset: 15, verticalOffset: 15 },
    ClosedCaptions: { horizontalAlignment: "Right", verticalAlignment: "Top", horizontalOffset: 15, verticalOffset: 470 },
    ArmorItems: { horizontalAlignment: "CenterTranslated", verticalAlignment: "Bottom", horizontalOffset: 0, verticalOffset: 160 },
    Hotbar: { horizontalAlignment: "CenterTranslated", verticalAlignment: "Bottom", horizontalOffset: 0, verticalOffset: 15 },
    BlockCounter: { horizontalAlignment: "CenterTranslated", verticalAlignment: "Bottom", horizontalOffset: 390, verticalOffset: 15 },
};

const PREVIEW_VALUES = {
    Text: {
        text: "SYSTEMBOUNCE // {username} // SYSTEM 6",
        color: 0,
        font: "Monaco",
        size: 10,
        align: "Center",
        decorations: { bold: false, italic: false, underline: false, strikethrough: false },
        shadow: { enabled: false, offsetX: 0, offsetY: 0, blurRadius: 0, color: 0 },
        glow: { enabled: false, radius: 0, color: 0 },
    },
    Image: {
        source: { active: "URL", value: { uRL: "/preview-assets/logo.svg" } },
        scale: 1,
        opacity: 100,
    },
    ArmorItems: {
        layout: "Horizontal",
    },
};

const components = [];
const componentById = new Map();
let maxZ = 0;

for (const name of metadata.components) {
    const definition = readJson(path.join(PUBLIC, "components", `${name.toLowerCase()}.json`));
    const alignment = PREVIEW_ALIGN[name] ?? definition.alignment;
    const state = {
        id: name,
        name,
        description: definition.description ?? "",
        singleton: definition.singleton !== false,
        enabled: PREVIEW_ENABLED.includes(name),
        alignment: { ...alignment },
        zIndex: ++maxZ,
        valuesTree: (definition.values ?? []).map(toTree),
        readOnly: false,
    };
    components.push(state);
    componentById.set(state.id, state);
}

function componentFlat(state) {
    return { ...flatten(state.valuesTree), ...(PREVIEW_VALUES[state.name] ?? {}) };
}

function componentPayload(state) {
    return {
        name: state.name,
        description: state.description,
        id: state.id,
        settings: {
            enabled: state.enabled,
            alignment: { ...state.alignment },
            zIndex: state.zIndex,
            ...componentFlat(state),
        },
    };
}

function componentList() {
    return components
        .slice()
        .sort((left, right) => left.zIndex - right.zIndex)
        .map(componentPayload);
}

function broadcastComponents() {
    broadcast("componentsUpdate", { source: "theme", themeId: THEME_ID, components: componentList() });
}

function catalogList() {
    return components.map((state) => ({
        name: state.name,
        description: state.description,
        id: state.name,
        singleton: state.singleton,
        canAdd: state.singleton ? !state.enabled : true,
    }));
}

function addComponent(id) {
    const existing = components.find((state) => state.name === id || state.id === id);
    if (!existing) return null;

    if (existing.singleton) {
        existing.enabled = true;
        broadcastComponents();
        return existing;
    }

    let counter = 2;
    let nextId = `${existing.name}-${counter}`;
    while (componentById.has(nextId)) {
        counter += 1;
        nextId = `${existing.name}-${counter}`;
    }

    const copy = {
        id: nextId,
        name: existing.name,
        description: existing.description,
        singleton: false,
        enabled: true,
        alignment: { ...existing.alignment, horizontalOffset: existing.alignment.horizontalOffset + 12 * (counter - 1), verticalOffset: existing.alignment.verticalOffset + 12 * (counter - 1) },
        zIndex: ++maxZ,
        valuesTree: clone(existing.valuesTree),
    };
    components.push(copy);
    componentById.set(copy.id, copy);
    broadcastComponents();
    return copy;
}

function componentSettingsTree(state) {
    return {
        name: state.name,
        valueType: "TOGGLEABLE",
        value: [
            { name: "Enabled", valueType: "BOOLEAN", value: state.enabled },
            ...clone(state.valuesTree),
            { name: "Alignment", valueType: "CONFIGURABLE", value: [] },
        ],
    };
}

function updateComponentSettings(state, body) {
    const nodes = Array.isArray(body?.value) ? body.value : [];
    const enabledNode = nodes.find((node) => node?.name === "Enabled" && node?.valueType === "BOOLEAN");
    if (enabledNode) {
        state.enabled = Boolean(enabledNode.value);
    }
    const values = nodes.filter((node) => node?.name !== "Enabled" && node?.name !== "Alignment");
    if (values.length > 0) {
        state.valuesTree = clone(values);
    }
    broadcastComponents();
}

// ---------------------------------------------------------------------------
// Preview player / target / inventory / modules
// ---------------------------------------------------------------------------

const PLAYER_UUID = "a1f0d2c4-5b6e-4c8d-9e0f-1a2b3c4d5e6f";
const TARGET_UUID = "7c3e9b21-4d5f-4a6b-8c7d-9e0f1a2b3c4d";

const EFFECTS = [
    { effect: "minecraft:speed", localizedName: "Speed", duration: 3600, amplifier: 1, ambient: false, infinite: false, visible: true, showIcon: true, color: 0xffc24a },
    { effect: "minecraft:fire_resistance", localizedName: "Fire Resistance", duration: 1200, amplifier: 0, ambient: false, infinite: false, visible: true, showIcon: true, color: 0xd97a3a },
    { effect: "minecraft:strength", localizedName: "Strength", duration: 2400, amplifier: 0, ambient: false, infinite: false, visible: true, showIcon: true, color: 0xc8433a },
];

const SCOREBOARD = {
    header: { color: "var(--sb-text)", text: "SYSTEMBOUNCE", bold: true },
    entries: [
        { name: { color: "var(--sb-text-muted)", text: "Online: " }, score: { color: "var(--sb-text)", text: "1,204" } },
        { name: { color: "var(--sb-text-muted)", text: "Ping: " }, score: { color: "var(--sb-text)", text: "24 ms" } },
        { name: { color: "var(--sb-text-muted)", text: "Kills: " }, score: { color: "var(--sb-text)", text: "12" } },
        { name: { color: "var(--sb-text-muted)", text: "Deaths: " }, score: { color: "var(--sb-text)", text: "3" } },
        { name: { color: "var(--sb-text-muted)", text: "K/D: " }, score: { color: "var(--sb-text)", text: "4.00" } },
    ],
};

const itemStack = (identifier, count = 1, extra = {}) => ({
    identifier: `minecraft:${identifier.replace(/^minecraft:/, "")}`,
    count,
    damage: extra.damage ?? 0,
    maxDamage: extra.maxDamage ?? 0,
    displayName: extra.displayName ?? "",
    enchantments: extra.enchantments,
});

const SWORD = itemStack("diamond_sword", 1, { damage: 230, maxDamage: 1561, enchantments: { sharpness: 5, unbreaking: 3, looting: 3, fire_aspect: 2 } });
const PICKAXE = itemStack("diamond_pickaxe", 1, { damage: 90, maxDamage: 1561, enchantments: { efficiency: 5, unbreaking: 3, fortune: 3 } });
const NETHERITE_SWORD = itemStack("netherite_sword", 1, { damage: 180, maxDamage: 2031, enchantments: { sharpness: 5, fire_aspect: 2 } });

const PLAYER_ARMOR = [
    itemStack("netherite_boots", 1, { damage: 90, maxDamage: 592, enchantments: { protection: 4, unbreaking: 3 } }),
    itemStack("netherite_leggings", 1, { damage: 150, maxDamage: 592, enchantments: { protection: 4, unbreaking: 3 } }),
    itemStack("netherite_chestplate", 1, { damage: 190, maxDamage: 592, enchantments: { protection: 4, unbreaking: 3 } }),
    itemStack("netherite_helmet", 1, { damage: 110, maxDamage: 407, enchantments: { protection: 4, unbreaking: 3, respiration: 3 } }),
];

const TARGET_ARMOR = [
    itemStack("iron_boots", 1, { damage: 40, maxDamage: 195 }),
    itemStack("diamond_leggings", 1, { damage: 80, maxDamage: 495, enchantments: { protection: 3 } }),
    itemStack("diamond_chestplate", 1, { damage: 120, maxDamage: 528, enchantments: { protection: 3 } }),
    itemStack("iron_helmet", 1, { damage: 20, maxDamage: 165 }),
];

const makePlayer = (options) => ({
    username: options.username,
    uuid: options.uuid,
    position: options.position ?? { x: 124.5, y: 64, z: -318.5 },
    blockPosition: options.blockPosition ?? { x: 124, y: 64, z: -319 },
    velocity: options.velocity ?? { x: 0.12, y: -0.08, z: 0.04 },
    selectedSlot: options.selectedSlot ?? 0,
    gameMode: options.gameMode ?? "survival",
    health: options.health ?? 20,
    actualHealth: options.actualHealth ?? options.health ?? 20,
    maxHealth: options.maxHealth ?? 20,
    absorption: options.absorption ?? 0,
    yaw: options.yaw ?? -38.5,
    pitch: options.pitch ?? 8.2,
    armor: options.armor ?? 0,
    food: options.food ?? 20,
    air: options.air ?? 300,
    maxAir: options.maxAir ?? 300,
    experienceLevel: options.experienceLevel ?? 0,
    experienceProgress: options.experienceProgress ?? 0,
    effects: options.effects ?? [],
    mainHandStack: options.mainHandStack ?? SWORD,
    offHandStack: options.offHandStack ?? itemStack("golden_apple", 16),
    armorItems: options.armorItems ?? [],
    scoreboard: options.scoreboard ?? SCOREBOARD,
});

const PLAYER = makePlayer({
    username: "SystemUser",
    uuid: PLAYER_UUID,
    position: { x: 124.5, y: 64, z: -318.5 },
    health: 16,
    actualHealth: 16,
    absorption: 4,
    armor: 18,
    food: 17,
    air: 280,
    experienceLevel: 27,
    experienceProgress: 0.62,
    effects: EFFECTS,
    mainHandStack: SWORD,
    armorItems: PLAYER_ARMOR,
});

const TARGET = makePlayer({
    username: "Vexal",
    uuid: TARGET_UUID,
    position: { x: 131.2, y: 64, z: -326.8 },
    health: 11,
    actualHealth: 11,
    armor: 12,
    food: 14,
    experienceLevel: 14,
    experienceProgress: 0.35,
    effects: [],
    mainHandStack: NETHERITE_SWORD,
    armorItems: TARGET_ARMOR,
    scoreboard: { header: { color: "var(--sb-text)", text: "VEXAL", bold: true }, entries: [] },
});

const INVENTORY = {
    armor: PLAYER_ARMOR,
    main: [
        SWORD, itemStack("golden_apple", 16), itemStack("ender_pearl", 8), itemStack("bow", 1, { damage: 120, maxDamage: 384, enchantments: { power: 4, infinity: 1 } }),
        itemStack("arrow", 32), PICKAXE, itemStack("obsidian", 64), itemStack("water_bucket", 1), itemStack("cooked_beef", 12),
        itemStack("golden_apple", 24), itemStack("totem_of_undying", 2), itemStack("ender_pearl", 16), itemStack("diamond", 14), itemStack("iron_ingot", 32),
        itemStack("oak_planks", 64), itemStack("cobblestone", 48), itemStack("netherite_ingot", 6), itemStack("experience_bottle", 12), itemStack("firework_rocket", 24),
        itemStack("shield", 1, { damage: 40, maxDamage: 336 }), itemStack("elytra", 1, { damage: 20, maxDamage: 432 }), itemStack("end_crystal", 4), itemStack("chorus_fruit", 10), itemStack("splash_potion", 3),
        itemStack("glowstone", 32), itemStack("anvil", 2), itemStack("enchanting_table", 1), itemStack("bookshelf", 8), itemStack("redstone_block", 12),
        itemStack("piston", 16), itemStack("sticky_piston", 8), itemStack("slime_block", 24), itemStack("honey_block", 6), itemStack("scaffolding", 48),
        itemStack("respawn_anchor", 3), itemStack("obsidian", 32),
    ],
    crafting: [itemStack("oak_planks", 12), itemStack("stick", 8), itemStack("iron_ingot", 4), itemStack("diamond", 2)],
    enderChest: [
        itemStack("diamond", 32), itemStack("netherite_ingot", 12), itemStack("golden_apple", 48), itemStack("totem_of_undying", 4),
        itemStack("ender_pearl", 32), itemStack("obsidian", 64), itemStack("ancient_debris", 8), itemStack("emerald", 24),
        itemStack("iron_block", 16), itemStack("gold_block", 8), itemStack("diamond_block", 4), itemStack("netherite_block", 2),
    ],
};

const KEYBINDS = [
    { bindName: "key.forward", key: { translationKey: "key.forward", localized: "W" } },
    { bindName: "key.back", key: { translationKey: "key.back", localized: "S" } },
    { bindName: "key.left", key: { translationKey: "key.left", localized: "A" } },
    { bindName: "key.right", key: { translationKey: "key.right", localized: "D" } },
    { bindName: "key.jump", key: { translationKey: "key.jump", localized: "Space" } },
    { bindName: "key.sneak", key: { translationKey: "key.sneak", localized: "Left Shift" } },
    { bindName: "key.sprint", key: { translationKey: "key.sprint", localized: "Left Control" } },
    { bindName: "key.attack", key: { translationKey: "key.attack", localized: "Left Button" } },
    { bindName: "key.use", key: { translationKey: "key.use", localized: "Right Button" } },
];

// [name, category, enabled, boundKey, modifiers]
const MODULE_SEED = [
    ["KillAura", "Combat", true, "key.keyboard.r", ["Shift"]],
    ["Criticals", "Combat", false, "key.keyboard.unknown", []],
    ["Velocity", "Combat", true, "key.keyboard.v", []],
    ["Reach", "Combat", false, "key.keyboard.unknown", []],
    ["AutoClicker", "Combat", false, "key.keyboard.unknown", []],
    ["AutoBlock", "Combat", false, "key.keyboard.unknown", []],
    ["Sprint", "Movement", true, "key.keyboard.i", []],
    ["Fly", "Movement", false, "key.keyboard.f", []],
    ["Speed", "Movement", false, "key.keyboard.g", []],
    ["NoSlow", "Movement", false, "key.keyboard.unknown", []],
    ["InventoryMove", "Movement", false, "key.keyboard.unknown", []],
    ["LongJump", "Movement", false, "key.keyboard.unknown", []],
    ["AutoArmor", "Player", true, "key.keyboard.p", []],
    ["AutoTool", "Player", false, "key.keyboard.unknown", []],
    ["ChestStealer", "Player", false, "key.keyboard.c", []],
    ["FastUse", "Player", false, "key.keyboard.unknown", []],
    ["AutoRespawn", "Player", false, "key.keyboard.unknown", []],
    ["Scaffold", "World", true, "key.keyboard.z", []],
    ["FastPlace", "World", true, "key.keyboard.m", []],
    ["Nuker", "World", false, "key.keyboard.unknown", []],
    ["Timer", "World", false, "key.keyboard.unknown", []],
    ["AutoMine", "World", false, "key.keyboard.unknown", []],
    ["ESP", "Render", true, "key.keyboard.n", []],
    ["Fullbright", "Render", true, "key.keyboard.b", []],
    ["Nametags", "Render", false, "key.keyboard.unknown", []],
    ["Tracers", "Render", false, "key.keyboard.unknown", []],
    ["XRay", "Render", false, "key.keyboard.unknown", []],
    ["AntiAFK", "Misc", true, "key.keyboard.k", []],
    ["AutoAccept", "Misc", false, "key.keyboard.unknown", []],
    ["ChatPrefix", "Misc", false, "key.keyboard.unknown", []],
    ["Spammer", "Misc", false, "key.keyboard.unknown", []],
    ["Disabler", "Exploit", false, "key.keyboard.unknown", []],
    ["AntiHunger", "Exploit", false, "key.keyboard.unknown", []],
    ["PingSpoof", "Exploit", false, "key.keyboard.unknown", []],
    ["FakePlayer", "Exploit", false, "key.keyboard.unknown", []],
    ["Taco", "Fun", false, "key.keyboard.t", []],
    ["Derp", "Fun", false, "key.keyboard.y", []],
    ["SkinDerp", "Fun", false, "key.keyboard.unknown", []],
    ["Panic", "Fun", false, "key.keyboard.unknown", []],
    ["ClickGUI", "Client", false, "key.keyboard.right.shift", []],
    ["HUD", "Client", false, "key.keyboard.unknown", []],
    ["Theme", "Client", false, "key.keyboard.unknown", []],
];

const MODULE_CATEGORIES = ["Combat", "Movement", "Player", "World", "Render", "Misc", "Exploit", "Fun", "Client"];

const modules = MODULE_SEED.map(([name, category, enabled, boundKey, modifiers], index) => ({
    name,
    category,
    keyBind: { boundKey, action: "Toggle", modifiers: [...modifiers] },
    enabled,
    description: `${name} · ${category} module`,
    hidden: false,
    aliases: [],
    tag: category.toLowerCase(),
    _index: index,
}));

const moduleByName = new Map(modules.map((module) => [module.name, module]));

const categoryIcons = {
    Combat: "img/clickgui/icon-combat.svg",
    Movement: "img/clickgui/icon-movement.svg",
    Player: "img/clickgui/icon-player.svg",
    World: "img/clickgui/icon-world.svg",
    Render: "img/clickgui/icon-render.svg",
    Misc: "img/clickgui/icon-misc.svg",
    Exploit: "img/clickgui/icon-exploit.svg",
    Fun: "img/clickgui/icon-fun.svg",
    Client: "img/clickgui/icon-client.svg",
};

const SERVERS = [
    {
        id: 1, address: "mc.hypixel.net", icon: SERVER_ICON,
        label: { color: "#ffffff", bold: true, text: "Hypixel" },
        players: { online: 42180, max: 100000 }, name: "Hypixel", online: true, playerCountLabel: "42.1K",
        protocolVersion: 772, version: "1.21.8", ping: 32, resourcePackPolicy: "Prompt",
    },
    {
        id: 2, address: "play.minemen.club", icon: SERVER_ICON,
        label: { color: "#8fa9ff", bold: true, text: "Minemen Club" },
        players: { online: 1284, max: 5000 }, name: "Minemen Club", online: true, playerCountLabel: "1,284",
        protocolVersion: 772, version: "1.21.8", ping: 48, resourcePackPolicy: "Prompt",
    },
    {
        id: 3, address: "play.cubecraft.net", icon: SERVER_ICON,
        label: { color: "#f6dc8a", bold: true, text: "CubeCraft" },
        players: { online: 8620, max: 30000 }, name: "CubeCraft", online: true, playerCountLabel: "8,620",
        protocolVersion: 772, version: "1.21.8", ping: 64, resourcePackPolicy: "Prompt",
    },
    {
        id: 4, address: "preview.systembounce.local", icon: SERVER_ICON,
        label: { color: "#7cc470", bold: true, text: "SystemBounce Test Server" },
        players: { online: 12, max: 100 }, name: "SystemBounce Test Server", online: true, playerCountLabel: "12",
        protocolVersion: 772, version: "1.21.8", ping: 9, resourcePackPolicy: "Prompt",
    },
];

const ACCOUNTS = [
    { avatar: "/preview-assets/avatar.svg", favorite: true, id: 1, invalid: false, type: "Mojang", username: "SystemUser", uuid: PLAYER_UUID },
    { avatar: "/preview-assets/avatar.svg", favorite: false, id: 2, invalid: false, type: "Mojang", username: "AltBounce", uuid: "b2e1c3d4-6f7a-4b8c-9d0e-2b3c4d5e6f70" },
];

const SESSION = {
    username: "SystemUser", type: "Mojang", service: "Mojang", avatar: "/preview-assets/avatar.svg",
    online: true, uuid: PLAYER_UUID,
};

const WORLDS = [
    { id: 1, name: "SystemBounce Survival", displayName: "SystemBounce Survival", lastPlayed: 1766400000000, gameMode: "Survival", difficulty: "Normal", icon: WORLD_ICON, hardcore: false, commandsAllowed: true, version: "1.21.8" },
    { id: 2, name: "Creative Lab", displayName: "Creative Lab", lastPlayed: 1766300000000, gameMode: "Creative", difficulty: "Peaceful", icon: WORLD_ICON, hardcore: false, commandsAllowed: true, version: "1.21.8" },
];

const CLIENT_INFO = {
    os: "windows", gameVersion: "1.21.8", clientVersion: "b250527.1430", clientName: "LiquidBounce",
    development: false, fps: 240, gameDir: "C:/Users/Preview/.minecraft", clientDir: "C:/Users/Preview/.liquidbounce",
    inGame: true, viaFabricPlus: false, hasProtocolHack: false,
};

const CLIENT_UPDATE = { development: false, commit: "systembounce-preview", update: undefined };

const CLIENT_USER = {
    uid: "preview-user", email: "preview@systembounce.local", name: "SystemUser", nickname: "SystemUser",
    roles: [{ id: "preview", displayName: "Preview" }],
};

const GAME_WINDOW = { width: 1280, height: 720, scaledWidth: 1280, scaledHeight: 720, scaleFactor: 2, guiScale: 2 };

// ---------------------------------------------------------------------------
// Mutable preview state
// ---------------------------------------------------------------------------

const previewState = { virtualScreen: "clickgui" };
const previewTheme = { themeMode: "auto" };

// ---------------------------------------------------------------------------
// WebSocket (RFC 6455 text frames only; enough for the client)
// ---------------------------------------------------------------------------

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const sockets = new Set();

function wsFrame(payload) {
    const data = Buffer.from(JSON.stringify(payload));
    if (data.length < 126) {
        return Buffer.concat([Buffer.from([0x81, data.length]), data]);
    }
    if (data.length < 65536) {
        const header = Buffer.alloc(4);
        header[0] = 0x81;
        header[1] = 126;
        header.writeUInt16BE(data.length, 2);
        return Buffer.concat([header, data]);
    }
    const header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(data.length), 2);
    return Buffer.concat([header, data]);
}

function wsSend(socket, name, event) {
    if (socket.destroyed || !socket.writable) return;
    try {
        socket.write(wsFrame({ name, event }));
    } catch {
        /* connection is going away */
    }
}

function broadcast(name, event) {
    for (const socket of sockets) {
        wsSend(socket, name, event);
    }
}

// Preview-only demo stream. Real notifications self-dismiss after 3 s, so the
// mock keeps replaying a few while the HUD screen is open and the screenshot
// script always catches the panel populated.
// Only the two toggle notices are replayed: Notifications dedupes ENABLED /
// DISABLED entries by message, so the header success notice from the initial
// stream never doubles up.
const PREVIEW_NOTICES = [
    { title: "KillAura", message: "Module enabled", severity: "ENABLED" },
    { title: "Velocity", message: "Module disabled", severity: "DISABLED" },
];

function broadcastPreviewEvents() {
    if (previewState.virtualScreen !== "hud") return;

    broadcast("closedCaptions", {
        entries: [
            { text: { color: "var(--sb-text)", text: "SystemBounce preview session" }, direction: "NONE", textColor: 0, backgroundColor: 0 },
            { text: { color: "var(--sb-text-muted)", text: "Vexal joined the game" }, direction: "LEFT", textColor: 0, backgroundColor: 0 },
        ],
    });
    // BlockCounter renders nothing until it gets a count: push one on demand so
    // promo captures and manual previews show the panel without waiting a tick.
    broadcast("blockCountChange", {
        nextBlock: "minecraft:obsidian",
        count: 64 + (previewState.hudTick ?? 0) % 5 * 7,
    });
    previewState.hudTick = (previewState.hudTick ?? 0) + 1;
    PREVIEW_NOTICES.forEach((notice, index) => {
        setTimeout(() => {
            if (previewState.virtualScreen === "hud") broadcast("notification", notice);
        }, index * 160);
    });
}

function startStream(socket) {
    const timers = [];
    const later = (delay, callback) => {
        timers.push(setTimeout(() => {
            if (!socket.destroyed) callback();
        }, delay));
    };
    const every = (interval, callback) => {
        timers.push(setInterval(() => {
            if (!socket.destroyed) callback();
        }, interval));
    };

    later(250, () => {
        wsSend(socket, "clientPlayerData", { playerData: PLAYER });
        wsSend(socket, "clientPlayerInventory", { inventory: INVENTORY });
    });
    later(420, () => wsSend(socket, "targetChange", { target: TARGET }));
    later(600, () => wsSend(socket, "notification", { title: "SystemBounce", message: "Theme preview loaded", severity: "SUCCESS" }));
    later(1000, () => wsSend(socket, "notification", { title: "KillAura", message: "Module enabled", severity: "ENABLED" }));
    later(1400, () => wsSend(socket, "notification", { title: "Velocity", message: "Module disabled", severity: "DISABLED" }));
    later(1600, () => {
        wsSend(socket, "closedCaptions", {
            entries: [
                { text: { color: "var(--sb-text)", text: "SystemBounce preview session" }, direction: "NONE", textColor: 0, backgroundColor: 0 },
                { text: { color: "var(--sb-text-muted)", text: "Vexal joined the game" }, direction: "LEFT", textColor: 0, backgroundColor: 0 },
            ],
        });
    });

    let tick = 0;
    every(750, () => {
        tick += 1;
        wsSend(socket, "clientPlayerData", { playerData: PLAYER });
        wsSend(socket, "targetChange", { target: TARGET });
    });
    every(2400, () => {
        const blocks = [64, 71, 78, 86, 92];
        wsSend(socket, "blockCountChange", {
            nextBlock: tick % 2 === 0 ? "minecraft:obsidian" : "minecraft:end_stone",
            count: blocks[Math.floor(tick / 2) % blocks.length],
        });
    });
    every(5000, () => wsSend(socket, "clientPlayerInventory", { inventory: INVENTORY }));
    every(4000, () => wsSend(socket, "clientPlayerEffect", { effects: EFFECTS }));
    every(7000, () => {
        const notices = [
            { title: "Scaffold", message: "Towering up", severity: "INFO" },
            { title: "ESP", message: "3 entities tracked", severity: "INFO" },
            { title: "AntiAFK", message: "Activity sent", severity: "SUCCESS" },
        ];
        wsSend(socket, "notification", notices[Math.floor(Math.random() * notices.length)]);
    });

    socket.on("close", () => {
        timers.forEach((timer) => {
            clearTimeout(timer);
            clearInterval(timer);
        });
        sockets.delete(socket);
    });
}

// ---------------------------------------------------------------------------
// Preview SVG assets (item textures, skins, effects)
// ---------------------------------------------------------------------------

const PALETTE = {
    steel: "#c9ced8", steelHi: "#eef1f5", steelLo: "#8b9099",
    gold: "#e2b84a", goldHi: "#f6dc8a", goldLo: "#a67c22",
    wood: "#8a5a2b", woodHi: "#b47a3c", woodLo: "#5f3d1c",
    red: "#c8433a", redHi: "#e56a5c", green: "#5a9e52", greenHi: "#7cc470",
    blue: "#4f7dd9", blueHi: "#7fa4ee", purple: "#7a5bb5", purpleHi: "#a184d6",
    diamond: "#4fd1c5", diamondHi: "#93f2ea", diamondLo: "#2b8b84",
    dark: "#3a3a40", darkHi: "#5a5a64", paper: "#e8e0cc", brown: "#7a5a38", brownHi: "#a67c52",
};

function itemSvg(identifier) {
    const id = String(identifier ?? "").toLowerCase();
    const has = (...keys) => keys.some((key) => id.includes(key));
    const cells = [];
    const put = (x, y, color, width = 1, height = 1) => {
        cells.push(`<rect x="${x * 8}" y="${y * 8}" width="${width * 8}" height="${height * 8}" fill="${color}"/>`);
    };
    const each = (list, color) => list.forEach(([x, y, width, height]) => put(x, y, color, width ?? 1, height ?? 1));
    const armorColor = has("netherite") ? ["#3d3644", "#5a5163", "#241f29"]
        : has("diamond") ? [PALETTE.diamond, PALETTE.diamondHi, PALETTE.diamondLo]
            : has("gold") ? [PALETTE.gold, PALETTE.goldHi, PALETTE.goldLo]
                : has("leather") ? [PALETTE.brown, PALETTE.brownHi, PALETTE.woodLo]
                    : [PALETTE.steel, PALETTE.steelHi, PALETTE.steelLo];

    if (has("sword", "saber", "blade")) {
        each([[3, 0], [4, 1], [2, 5], [3, 5]], PALETTE.steel);
        each([[4, 0], [3, 1], [2, 2], [1, 3]], PALETTE.steelHi);
        each([[5, 1], [4, 2], [3, 3], [2, 4]], PALETTE.steelLo);
        each([[1, 5, 6, 1]], PALETTE.gold);
        each([[3, 6, 2, 2]], PALETTE.wood);
        each([[3, 7, 2, 1]], PALETTE.goldHi);
    } else if (has("pickaxe")) {
        each([[3, 2, 1, 6]], PALETTE.wood);
        each([[2, 0, 4, 2]], PALETTE.diamond);
        each([[3, 0, 2, 1]], PALETTE.diamondHi);
        each([[1, 1, 6, 1]], PALETTE.diamondLo);
    } else if (has("axe")) {
        each([[3, 2, 1, 6]], PALETTE.wood);
        each([[4, 1, 3, 3]], PALETTE.steel);
        each([[4, 1, 2, 1]], PALETTE.steelHi);
        each([[6, 2, 1, 2]], PALETTE.steelLo);
    } else if (has("shovel")) {
        each([[3, 2, 1, 6]], PALETTE.wood);
        each([[2, 0, 4, 2]], PALETTE.steel);
        each([[3, 0, 2, 1]], PALETTE.steelHi);
    } else if (has("bow")) {
        each([[2, 1], [1, 2], [1, 3], [1, 4], [2, 5]], PALETTE.wood);
        each([[2, 2], [2, 3], [2, 4]], PALETTE.woodHi);
        each([[3, 2, 1, 3]], PALETTE.paper);
        each([[3, 1, 1, 1]], PALETTE.woodLo);
    } else if (has("arrow")) {
        each([[3, 2, 1, 5]], PALETTE.wood);
        each([[2, 0, 2, 2]], PALETTE.steel);
        each([[2, 6, 2, 2]], PALETTE.red);
    } else if (has("golden_apple", "apple")) {
        const base = has("golden") ? PALETTE.gold : PALETTE.red;
        const hi = has("golden") ? PALETTE.goldHi : PALETTE.redHi;
        each([[2, 2, 4, 4]], base);
        each([[1, 3, 1, 2], [6, 3, 1, 2]], base);
        each([[3, 2, 2, 1]], hi);
        each([[4, 0, 1, 2]], PALETTE.woodLo);
        each([[5, 1, 1, 1]], PALETTE.green);
    } else if (has("potion", "bottle")) {
        each([[3, 0, 2, 2]], PALETTE.wood);
        each([[2, 2, 4, 5]], PALETTE.blue);
        each([[3, 3, 2, 3]], PALETTE.blueHi);
        each([[2, 6, 4, 1]], PALETTE.blue);
    } else if (has("totem")) {
        each([[3, 0, 2, 2]], PALETTE.goldHi);
        each([[2, 2, 4, 4]], PALETTE.gold);
        each([[2, 2, 1, 3]], PALETTE.goldHi);
        each([[2, 6, 4, 1]], PALETTE.goldLo);
        each([[3, 3, 2, 1]], PALETTE.green);
    } else if (has("pearl")) {
        each([[2, 2, 4, 4]], "#2f6f6a");
        each([[2, 2, 3, 3]], "#4fb7ad");
        each([[3, 3, 2, 2]], "#9be6df");
    } else if (has("diamond") && !has("block", "sword", "pickaxe", "axe", "shovel", "helmet", "chestplate", "leggings", "boots")) {
        each([[3, 1], [2, 2], [1, 3], [1, 4], [2, 5], [3, 6], [4, 1], [5, 2], [6, 3], [6, 4], [5, 5], [4, 6]], PALETTE.diamond);
        each([[3, 2, 2, 3]], PALETTE.diamondHi);
        each([[2, 4, 4, 1]], PALETTE.diamondLo);
    } else if (has("helmet", "chestplate", "leggings", "boots", "elytra", "shield")) {
        const [base, hi, lo] = has("elytra") ? ["#8a7c9c", "#b4a8c4", "#5c526b"] : has("shield") ? [PALETTE.wood, PALETTE.woodHi, PALETTE.woodLo] : armorColor;
        if (has("helmet") || has("shield")) {
            each([[2, 1, 4, 1]], hi);
            each([[1, 2, 6, 4]], base);
            each([[2, 5, 4, 1]], base);
            each([[2, 2, 1, 3]], hi);
            each([[4, 3, 2, 2]], lo);
        } else if (has("chestplate") || has("elytra")) {
            each([[1, 1, 6, 2]], base);
            each([[1, 1, 2, 1], [5, 1, 2, 1]], hi);
            each([[2, 3, 4, 4]], base);
            each([[3, 3, 2, 4]], hi);
            each([[2, 6, 4, 1]], lo);
        } else if (has("leggings")) {
            each([[2, 1, 4, 2]], base);
            each([[3, 1, 2, 1]], hi);
            each([[2, 3, 2, 5], [4, 3, 2, 5]], base);
            each([[2, 7, 2, 1], [4, 7, 2, 1]], lo);
        } else {
            each([[2, 3, 2, 4], [4, 3, 2, 4]], base);
            each([[1, 6, 3, 2], [4, 6, 3, 2]], hi);
            each([[1, 7, 3, 1], [4, 7, 3, 1]], lo);
        }
    } else if (has("obsidian", "crying_obsidian")) {
        each([[1, 1, 6, 6]], "#2b2440");
        each([[2, 2, 2, 2], [4, 4, 2, 2]], "#3c3357");
        each([[4, 2, 1, 1], [2, 5, 1, 1]], "#5a4d7d");
        each([[1, 1, 6, 1], [1, 6, 6, 1]], "#1b1628");
    } else if (has("end_stone")) {
        each([[1, 1, 6, 6]], "#d8cf9c");
        each([[2, 2, 2, 2], [4, 4, 2, 2]], "#b8ae78");
        each([[4, 2, 2, 1], [2, 4, 2, 1]], "#f0e8b8");
    } else if (has("stone", "cobblestone", "deepslate")) {
        each([[1, 1, 6, 6]], "#8b8f98");
        each([[2, 2, 2, 2], [4, 4, 2, 2]], "#6c7079");
        each([[4, 2, 2, 2]], "#a9adb6");
    } else if (has("plank", "oak", "wood", "chest", "crafting", "bookshelf")) {
        each([[1, 1, 6, 6]], PALETTE.wood);
        each([[1, 2, 6, 1], [1, 4, 6, 1]], PALETTE.woodLo);
        each([[2, 1, 2, 1], [4, 3, 2, 1]], PALETTE.woodHi);
    } else if (has("water", "bucket", "ice")) {
        each([[1, 2, 6, 5]], PALETTE.steel);
        each([[2, 3, 4, 3]], "#4f7dd9");
        each([[2, 3, 4, 1]], "#7fa4ee");
        each([[3, 1, 2, 1]], PALETTE.steelLo);
    } else if (has("beef", "pork", "bread", "apple", "fruit", "chorus", "cookie")) {
        each([[2, 2, 4, 4]], "#a65a3a");
        each([[3, 2, 3, 2]], "#d98a5c");
        each([[2, 5, 4, 1]], "#6e3a22");
    } else if (has("ingot", "iron", "netherite", "gold", "emerald", "redstone", "glowstone", "anvil")) {
        const base = has("emerald") ? "#3fbf7f" : has("redstone") ? "#c8433a" : has("glowstone") ? "#f6dc8a" : has("gold") ? PALETTE.gold : has("netherite") ? "#4a4354" : PALETTE.steel;
        const hi = has("emerald") ? "#8ee8b8" : has("redstone") ? "#e56a5c" : has("gold") ? PALETTE.goldHi : PALETTE.steelHi;
        each([[1, 3, 3, 2], [3, 2, 4, 4], [4, 3, 2, 2]], base);
        each([[2, 3, 2, 1], [4, 3, 2, 1]], hi);
    } else if (has("boat", "minecart", "rail")) {
        each([[1, 2, 6, 3]], PALETTE.wood);
        each([[2, 1, 4, 1]], PALETTE.woodHi);
        each([[2, 5, 1, 1], [5, 5, 1, 1]], PALETTE.dark);
    } else {
        each([[2, 2, 4, 4]], PALETTE.paper);
        each([[3, 1, 2, 1], [1, 3, 1, 2], [6, 3, 1, 2], [3, 6, 2, 1]], PALETTE.dark);
        each([[3, 3, 2, 2]], "#4fd1c5");
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" shape-rendering="crispEdges">${cells.join("")}</svg>`;
}

function effectSvg(effectId) {
    const id = String(effectId ?? "").toLowerCase();
    const color = id.includes("speed") ? "#4fd1c5"
        : id.includes("fire") ? "#e56a5c"
            : id.includes("strength") ? "#e2b84a"
                : id.includes("regeneration") ? "#7cc470"
                    : id.includes("night") ? "#7a5bb5"
                        : "#8fa9ff";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">` +
        `<rect x="12" y="4" width="8" height="8" fill="${color}"/>` +
        `<rect x="8" y="12" width="16" height="8" fill="${color}"/>` +
        `<rect x="4" y="20" width="24" height="8" fill="${color}"/>` +
        `<rect x="12" y="4" width="4" height="4" fill="#f4efe1"/>` +
        `</svg>`;
}

function hashString(value) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
}

function skinSvg(uuid) {
    const palettes = [
        ["#e2b84a", "#5a3d1c", "#f4efe1", "#3a2a14"],
        ["#4f7dd9", "#1e2f5c", "#f4efe1", "#14203f"],
        ["#5a9e52", "#254a22", "#f4efe1", "#173015"],
        ["#c8433a", "#5c1a15", "#f4efe1", "#3a0f0c"],
        ["#7a5bb5", "#2f2152", "#f4efe1", "#1d1436"],
        ["#4fd1c5", "#1c5651", "#f4efe1", "#0f332f"],
    ];
    const [skin, hair, eye, mouth] = palettes[hashString(String(uuid ?? "player")) % palettes.length];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" shape-rendering="crispEdges">` +
        `<rect width="64" height="64" fill="#2a2823"/>` +
        `<rect x="12" y="8" width="40" height="14" fill="${hair}"/>` +
        `<rect x="12" y="20" width="40" height="32" fill="${skin}"/>` +
        `<rect x="8" y="20" width="6" height="16" fill="${hair}"/>` +
        `<rect x="50" y="20" width="6" height="16" fill="${hair}"/>` +
        `<rect x="20" y="30" width="7" height="6" fill="${eye}"/>` +
        `<rect x="37" y="30" width="7" height="6" fill="${eye}"/>` +
        `<rect x="27" y="43" width="10" height="4" fill="${mouth}"/>` +
        `</svg>`;
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

const MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".txt": "text/plain; charset=utf-8",
};

function sendJson(res, status, data) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(body),
    });
    res.end(body);
}

function sendText(res, status, contentType, body) {
    res.writeHead(status, {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
        "Content-Length": Buffer.byteLength(body),
    });
    res.end(body);
}

function readBody(req) {
    return new Promise((resolve) => {
        const chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => {
            const raw = Buffer.concat(chunks).toString("utf8");
            if (!raw) return resolve({});
            try {
                resolve(JSON.parse(raw));
            } catch {
                resolve({});
            }
        });
        req.on("error", () => resolve({}));
    });
}

function serveFile(res, filePath, method = "GET") {
    let stat;
    try {
        stat = fs.statSync(filePath);
    } catch {
        return false;
    }
    if (!stat.isFile()) return false;
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] ?? "application/octet-stream";
    res.writeHead(200, {
        "Content-Type": type,
        "Content-Length": stat.size,
        "Cache-Control": filePath.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-store",
    });
    if (method === "HEAD") {
        res.end();
    } else {
        fs.createReadStream(filePath).pipe(res);
    }
    return true;
}

// ---------------------------------------------------------------------------
// REST routing
// ---------------------------------------------------------------------------

function humanizeKey(key) {
    const value = String(key ?? "").replace(/^key\.(keyboard|mouse)\./, "").replace(/[._-]+/g, " ").trim();
    if (!value || value === "unknown") return "Unknown";
    return value.split(" ").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

async function handleApi(req, res, url) {
    const pathname = url.pathname;
    const method = req.method ?? "GET";
    const body = method === "GET" || method === "HEAD" ? {} : await readBody(req);

    // ----- preview control -------------------------------------------------
    if (pathname === `${API}/preview/state`) {
        return sendJson(res, 200, {
            preview: true,
            virtualScreen: previewState.virtualScreen,
            theme: { ...previewTheme, settings: themeSettings() },
            components: componentList(),
            modules: modules.map((module) => ({ name: module.name, enabled: module.enabled })),
        });
    }
    if (pathname === `${API}/preview/screen` && method === "POST") {
        const name = String(body.name ?? "none");
        previewState.virtualScreen = name;
        broadcast("virtualScreen", { screenName: name, action: "open" });
        if (name === "hud") {
            // The HUD mounts after the screen event; replay the demo events once
            // the listeners are attached so a screenshot always catches them.
            setTimeout(broadcastPreviewEvents, 900);
        }
        return sendJson(res, 200, { name });
    }
    if (pathname === `${API}/preview/theme` && method === "POST") {
        if (body.themeMode !== undefined) {
            const mode = String(body.themeMode);
            if (["auto", "light", "dark"].includes(mode)) {
                previewTheme.themeMode = mode;
                themeStored.themeMode = mode;
                broadcast("valueChanged", { value: { name: "ThemeMode" } });
            }
        }
        for (const [key, value] of Object.entries(body)) {
            if (key === "themeMode") continue;
            const name = THEME_VALUE_BY_LOWER.get(key.toLowerCase());
            if (!name) continue;
            themeStored[camel(name)] = THEME_COLOR_KEYS.has(camel(name)) ? Number(value) >>> 0 : value;
            broadcast("valueChanged", { value: { name } });
        }
        return sendJson(res, 200, { ...previewTheme, settings: themeSettings() });
    }
    if (pathname === `${API}/preview/component` && method === "POST") {
        const state = componentById.get(String(body.id ?? "")) ?? components.find((candidate) => candidate.name === body.id);
        if (!state) return sendJson(res, 404, { error: "unknown component" });
        if (body.enabled !== undefined) state.enabled = Boolean(body.enabled);
        if (body.settings && typeof body.settings === "object") {
            const flat = componentFlat(state);
            const merged = { ...flat, ...body.settings };
            // Rebuild values tree from the original definition, applying overrides.
            const definition = readJson(path.join(PUBLIC, "components", `${state.name.toLowerCase()}.json`));
            state.valuesTree = (definition.values ?? []).map(toTree);
            applyFlatToTree(state.valuesTree, merged);
        }
        broadcastComponents();
        return sendJson(res, 200, componentPayload(state));
    }

    // ----- screen escape ownership (escape.ts) -----------------------------
    if (pathname === `${API}/client/screen/escape` && method === "PUT") {
        return sendJson(res, 200, {});
    }

    // ----- components (native + theme) ------------------------------------
    const componentMatch = pathname.match(/^\/api\/v1\/client\/components\/([^/]+)(?:\/(catalog|alignment|z-index|settings|file))?$/);
    if (componentMatch) {
        const [, id, action] = componentMatch;
        if (id === "native" && !action) {
            return sendJson(res, 200, []);
        }
        if (!action) {
            if (method === "GET") {
                return sendJson(res, 200, id === THEME_ID || componentById.has(id) ? componentList() : []);
            }
            if (method === "POST") {
                const added = addComponent(id);
                return added ? sendJson(res, 200, { name: added.name, description: added.description, id: added.id, settings: { enabled: added.enabled, alignment: { ...added.alignment } } }) : sendJson(res, 404, { error: "unknown component" });
            }
        }
        if (action === "catalog" && method === "GET") {
            return sendJson(res, 200, catalogList());
        }
        const state = componentById.get(id);
        if (!state) return sendJson(res, 404, { error: `unknown component ${id}` });
        if (action === "alignment" && method === "POST") {
            state.alignment = {
                horizontalAlignment: body.horizontalAlignment ?? state.alignment.horizontalAlignment,
                verticalAlignment: body.verticalAlignment ?? state.alignment.verticalAlignment,
                horizontalOffset: Number(body.horizontalOffset ?? state.alignment.horizontalOffset),
                verticalOffset: Number(body.verticalOffset ?? state.alignment.verticalOffset),
            };
            broadcastComponents();
            return sendJson(res, 200, { ...state.alignment });
        }
        if (action === "z-index" && method === "POST") {
            state.zIndex = ++maxZ;
            broadcastComponents();
            return sendJson(res, 200, { zIndex: state.zIndex });
        }
        if (action === "settings") {
            if (method === "GET") return sendJson(res, 200, componentSettingsTree(state));
            if (method === "PUT") {
                updateComponentSettings(state, body);
                return sendJson(res, 200, {});
            }
        }
        if (action === "file" && method === "GET") {
            return sendText(res, 200, "image/svg+xml", `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="120" viewBox="0 0 180 120"><rect width="180" height="120" fill="#f4efe1"/><rect x="6" y="6" width="168" height="108" fill="none" stroke="#2a2823" stroke-width="2"/><rect x="6" y="6" width="168" height="18" fill="#2a2823"/><rect x="14" y="12" width="6" height="6" fill="#f4efe1"/><rect x="26" y="12" width="26" height="6" fill="#f4efe1"/><text x="90" y="72" text-anchor="middle" font-family="monospace" font-size="16" fill="#2a2823">IMAGE</text></svg>`);
        }
        return sendJson(res, 404, { error: "unknown component route" });
    }

    // ----- resources -------------------------------------------------------
    if (pathname === `${API}/client/resource` && (url.searchParams.get("id") ?? "").includes("unknown_server")) {
        const buf = Buffer.from(WORLD_ICON, "base64");
        res.writeHead(200, {"Content-Type": "image/png", "Cache-Control": "no-store", "Content-Length": buf.length});
        return res.end(buf);
    }
    if (pathname === `${API}/client/resource/itemTexture`) {
        return sendText(res, 200, "image/svg+xml", itemSvg(url.searchParams.get("id") ?? ""));
    }
    if (pathname === `${API}/client/resource/effectTexture`) {
        return sendText(res, 200, "image/svg+xml", effectSvg(url.searchParams.get("id") ?? ""));
    }
    if (pathname === `${API}/client/resource/skin`) {
        return sendText(res, 200, "image/svg+xml", skinSvg(url.searchParams.get("uuid") ?? ""));
    }

    // ----- theme -----------------------------------------------------------
    if (pathname === `${API}/client/theme/${THEME_ID}`) {
        if (method === "GET") {
            return sendJson(res, 200, {
                name: metadata.name,
                id: THEME_ID,
                colors: { accent: themeStored.accent >>> 0, tint: 0 },
                settings: themeSettings(),
            });
        }
        return sendJson(res, 200, {});
    }

    // ----- modules ---------------------------------------------------------
    if (pathname === `${API}/client/modules` && method === "GET") {
        return sendJson(res, 200, modules.map(({ _index, ...module }) => module));
    }
    if (pathname === `${API}/client/modules/categories` && method === "GET") {
        return sendJson(res, 200, MODULE_CATEGORIES.map((name) => ({ name, icon: categoryIcons[name] ?? null })));
    }
    if (pathname === `${API}/client/module` && method === "GET") {
        const module = moduleByName.get(url.searchParams.get("name") ?? "");
        return module ? sendJson(res, 200, module) : sendJson(res, 404, { error: "unknown module" });
    }
    if (pathname === `${API}/client/modules/settings`) {
        const name = url.searchParams.get("name") ?? "";
        if (name === "HUD") {
            if (method === "GET") return sendJson(res, 200, hudSettingsTree());
            if (method === "PUT") {
                applyHudSettings(body);
                return sendJson(res, 200, {});
            }
        }
        const module = moduleByName.get(name);
        if (!module) return sendJson(res, 404, { error: `unknown module ${name}` });
        if (method === "GET") {
            return sendJson(res, 200, {
                name: module.name,
                value: [
                    { name: "Bind", valueType: "BOOLEAN", value: true },
                    { name: "Enabled", valueType: "BOOLEAN", value: module.enabled },
                ],
            });
        }
        return sendJson(res, 200, {});
    }
    if (pathname === `${API}/client/modules/toggle` && method === "POST") {
        const module = moduleByName.get(String(body.name ?? ""));
        if (!module) return sendJson(res, 404, { error: "unknown module" });
        module.enabled = Boolean(body.enabled);
        broadcast("moduleToggle", { moduleName: module.name, hidden: Boolean(module.hidden), enabled: module.enabled });
        return sendJson(res, 200, {});
    }

    // ----- game / client state --------------------------------------------
    const simpleGet = {
        "/client/player": () => PLAYER,
        "/client/player/inventory": () => INVENTORY,
        "/client/crosshair": () => ({ type: "miss", pos: { x: 0, y: 0, z: 0 } }),
        "/client/keybinds": () => KEYBINDS,
        "/client/input": () => {
            const key = url.searchParams.get("key") ?? "";
            return { translationKey: key, localized: humanizeKey(key) };
        },
        "/client/session": () => SESSION,
        "/client/servers": () => SERVERS,
        "/client/servers/lan": () => [],
        "/client/accounts": () => ACCOUNTS,
        "/client/worlds": () => WORLDS,
        "/client/proxies": () => [],
        "/client/proxy": () => null,
        "/client/protocols": () => [{ name: "1.21.8", version: 772 }, { name: "1.8.9", version: 47 }],
        "/client/protocols/protocol": () => ({ name: "1.21.8", version: 772 }),
        "/client/protocol": () => ({ name: "1.21.8", version: 772 }),
        "/client/info": () => CLIENT_INFO,
        "/client/update": () => CLIENT_UPDATE,
        "/client/window": () => GAME_WINDOW,
        "/client/global": () => ({ name: "Global", value: [] }),
        "/client/spoofer": () => ({
            name: "Spoofer",
            valueType: "CONFIGURABLE",
            value: [{ name: "Enabled", valueType: "BOOLEAN", value: false }],
        }),
        "/client/localStorage/all": () => ({ items: [] }),
        "/client/virtualScreen": () => ({ name: previewState.virtualScreen }),
        "/client/browser": () => ({ url: "https://liquidbounce.net/" }),
        "/client/user": () => CLIENT_USER,
    };

    const simplePath = pathname.startsWith(API) ? pathname.slice(API.length) : pathname;
    if (simpleGet[simplePath] && (method === "GET" || method === "HEAD")) {
        return sendJson(res, 200, simpleGet[simplePath]());
    }

    // Screen changes are owned by the real client; in the browser preview the
    // hash router drives navigation, so acknowledge and keep the mock in sync.
    if (pathname === `${API}/client/screen` && (method === "PUT" || method === "DELETE")) {
        if (method === "PUT" && body.name) {
            previewState.screen = String(body.name);
        }
        return sendJson(res, 200, {});
    }
    if (pathname.startsWith(`${API}/client/module/`) && method === "GET") {
        const name = decodeURIComponent(pathname.slice(`${API}/client/module/`.length));
        return sendJson(res, 200, modules.find((m) => m.name === name) ?? { name, enabled: false, category: "Misc" });
    }
    if (pathname === `${API}/client/connection`) {
        return sendJson(res, 200, { remoteAddress: "203.0.113.24:52144", serverAddress: "mc.hypixel.net", proxy: false });
    }
    if (pathname === `${API}/client/virtualScreen` && method === "POST") {
        const name = String(body.name ?? "none");
        previewState.virtualScreen = name;
        return sendJson(res, 200, { name });
    }
    if (pathname === `${API}/client/hud-editor` && method === "PUT") {
        return sendJson(res, 200, {});
    }
    if (pathname === `${API}/client/localStorage/all` && method === "PUT") {
        return sendJson(res, 200, {});
    }
    if (pathname === `${API}/client/global` && method === "PUT") {
        return sendJson(res, 200, {});
    }
    if (pathname === `${API}/client/spoofer` && method === "PUT") {
        return sendJson(res, 200, {});
    }
    if (pathname === `${API}/client/typing` || pathname === `${API}/client/typing`) {
        return sendJson(res, 200, {});
    }
    if (pathname.startsWith(`${API}/client/registry/`)) {
        return sendJson(res, 200, {});
    }
    if (pathname === `${API}/client/openLink` || pathname === `${API}/client/openFile` || pathname === `${API}/client/connect` || pathname === `${API}/client/openWorld` || pathname === `${API}/client/account/login` || pathname === `${API}/client/account/restore`) {
        return sendJson(res, 200, { success: false });
    }
    if (pathname === `${API}/client/accounts` && method === "POST") {
        return sendJson(res, 200, {});
    }
    if (pathname === `${API}/client/worlds` && method === "POST") {
        return sendJson(res, 200, {});
    }

    return sendJson(res, 404, { error: `no mock route for ${method} ${pathname}` });
}

function applyFlatToTree(tree, flat) {
    for (const node of tree) {
        const key = camel(node.name);
        if (node.valueType === "CONFIGURABLE") {
            if (flat[key] && typeof flat[key] === "object") applyFlatToTree(node.value, flat[key]);
        } else if (node.valueType === "TOGGLEABLE") {
            const value = flat[key];
            if (value && typeof value === "object") {
                if (node.value[0]?.name === "Enabled") node.value[0].value = Boolean(value.enabled);
                applyFlatToTree(node.value.slice(1), value);
            }
        } else if (node.valueType === "CHOICE") {
            const value = flat[key];
            if (value && typeof value === "object" && typeof value.active === "string" && node.choices?.[value.active]) {
                node.active = value.active;
                if (value.value) applyFlatToTree(node.choices[value.active].value, value.value);
            }
        } else if (key in flat) {
            node.value = flat[key];
        }
    }
}

// ---------------------------------------------------------------------------
// Static file serving
// ---------------------------------------------------------------------------

function handleStatic(req, res, url) {
    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405);
        return res.end();
    }

    let pathname;
    try {
        pathname = decodeURIComponent(url.pathname);
    } catch {
        pathname = url.pathname;
    }

    if (pathname.startsWith("/preview-assets/")) {
        const file = path.join(PREVIEW_ASSETS, path.basename(pathname));
        if (serveFile(res, file, req.method)) return;
    }

    // `metadata.json` is fetched from the site root by the client.
    if (pathname === "/metadata.json" || pathname === "/components" || pathname.startsWith("/components/") || pathname.startsWith("/fonts/") || pathname.startsWith("/img/") || pathname.startsWith("/sounds/") || pathname.startsWith("/splash/") || pathname.startsWith("/backgrounds/")) {
        const candidate = path.join(DIST, pathname);
        if (candidate.startsWith(DIST) && serveFile(res, candidate, req.method)) return;
    }

    const candidate = path.join(DIST, pathname === "/" ? "index.html" : pathname);
    if (candidate.startsWith(DIST) && serveFile(res, candidate, req.method)) return;

    // SPA fallback for unknown non-file routes.
    if (!path.extname(pathname)) {
        const index = path.join(DIST, "index.html");
        if (serveFile(res, index, req.method)) return;
    }

    sendText(res, 404, "text/plain; charset=utf-8", "Not found. Run `npm run build` first, then start the preview server.");
}

// ---------------------------------------------------------------------------
// Server bootstrap
// ---------------------------------------------------------------------------

const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? `${HOST}:${PORT}`}`);
    if (url.pathname.startsWith(API)) {
        handleApi(req, res, url).catch((error) => {
            console.error("[api]", error);
            if (!res.headersSent) sendJson(res, 500, { error: String(error?.message ?? error) });
            else res.end();
        });
        return;
    }
    try {
        handleStatic(req, res, url);
    } catch (error) {
        console.error("[static]", error);
        if (!res.headersSent) sendText(res, 500, "text/plain; charset=utf-8", "Internal error");
        else res.end();
    }
});

server.on("upgrade", (req, socket) => {
    let url;
    try {
        url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    } catch {
        socket.destroy();
        return;
    }
    if (!req.headers["sec-websocket-key"]) {
        socket.destroy();
        return;
    }
    const accept = crypto.createHash("sha1").update(`${req.headers["sec-websocket-key"]}${WS_GUID}`).digest("base64");
    socket.write([
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "",
        "",
    ].join("\r\n"));
    socket.setNoDelay(true);
    sockets.add(socket);
    socket.on("data", (chunk) => {
        if (chunk.length > 0 && (chunk[0] & 0x0f) === 8) {
            try {
                socket.end(Buffer.from([0x88, 0x00]));
            } catch {
                socket.destroy();
            }
        }
    });
    socket.on("error", () => sockets.delete(socket));
    startStream(socket);
});

server.listen(PORT, HOST, () => {
    console.log(`[SystemBounce] preview server ready at http://${HOST}:${PORT}`);
    console.log(`[SystemBounce] theme=${THEME_ID}  components=${components.length}  modules=${modules.length}`);
    setInterval(() => {
        if (previewState.virtualScreen === "hud") {
            setTimeout(broadcastPreviewEvents, 0);
        }
    }, 2600);
    if (!fs.existsSync(path.join(DIST, "index.html"))) {
        console.warn("[SystemBounce] dist/index.html not found — run `npm run build` first.");
    }
});
