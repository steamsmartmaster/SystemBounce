# SystemBounce

**System 6 / system.css for LiquidBounce — warm paper and ink by day, deep charcoal and cream at night.**

SystemBounce replaces rounded cards and soft shadows with the ordered, hard-edged desktop of classic Macintosh System 6: 1px ink borders, double-outlined windows, title bars with close boxes, captions and racing stripes, a dithered paper desktop, and crisp monospaced type that stays readable at 12–16px.

Two monochrome palettes — **Paper** (light) and **Graphite** (dark) — share the same semantic tokens. Switching modes swaps the palette, never the layout; every panel background and border follows. A third **Auto** mode follows your operating system.

Built on the LiquidBounce default theme and tested with **LiquidBounce 0.43.0 / Minecraft 26.3**.

## What's inside

### A full System 6 interface
- **ClickGUI** — a paper desktop with a title bar, category tabs, module panels, hard 1px borders, 2–4px pixel shadows and a dithered wallpaper. Module rows, search fields, dropdowns, switches, sliders and colour pickers are all restyled.
- **HUD Editor** — tool-panel chrome, draggable component frames and per-component settings popovers that match the desktop.
- **Menus and overlays** — title, multiplayer, singleplayer, Alt Manager, account switcher, proxy manager, browser, inventory, connecting and disconnected screens; modals use double outlines and title bars with close boxes.
- **New `THEME` tab in ClickGUI** — a System 6 control panel for the theme settings below, with live preview, per-item reset and a full reset. It writes to the same values as the native **HUD → Themes → Systembounce** settings.

### 21 HUD components
Every built-in Web HUD component is included, restyled and exposed in the HUD Editor:

`Watermark` · `TabGui` · `ArrayList` · `TargetHud` · `ArmorItems` · `Minimap` · `BlockCounter` · `Hotbar` · `Inventory` · `CraftingInventory` · `EnderChestInventory` · `InventoryStatistics` · `Keystrokes` · `Effects` · `KeyBinds` · `ClosedCaptions` · `Notifications` · `Scoreboard` · `Text` · `Image` · `Taco`

- **ArrayList** — each entry is its own bordered strip that fits the rendered name and suffix, with a 2px accent bar and 2px gaps. Shows tags, supports ascending/descending order and the client's spaced-names option.
- **Minimap** — a drawn retro radar: local player arrow and heading, coordinates, a compass ring with N/E/S/W, a clock, grid, scanline and target marker. Settings include map background, border, entity-marker colour, compass and clock colours, and toggles for compass, clock and coordinates.
- **TargetHud** — name, health/absorption bar, distance, armour and status effects on a bordered panel.
- **ArmorItems** — armour slots with durability bars and optional slot background overrides.
- **Hotbar** — selected-slot border, background opacity and RPG HUD colours.
- **Text / Image** — reusable non-singleton components; Text has size, colour, font, decorations, shadow/glow and alignment; Image has background, border and scaling/placement modes.
- **Watermark** — SystemBounce wordmark and version with selectable display or monospace font.

### Typography
- `ChicagoFLF` — titles, captions, buttons and HUD headers
- `Monaco` — body, values and the client's native font (`nativeFont: Monaco Regular`), normalized so 12–16px stays legible
- `ChiKareGo2` and `FindersKeepers` — optional display faces bundled for Text and Watermark

## Customize it

### Theme settings (ClickGUI → `THEME`, or HUD → Themes → Systembounce)

| Setting | Options | Default |
|---|---|---|
| Theme mode | Auto / Light / Dark | Auto |
| Light background | colour | `#f4efe1` warm paper |
| Light border | colour | `#2a2823` ink |
| Dark background | colour | `#1c1c1e` charcoal |
| Dark border | colour | `#8f8a7e` mid grey |
| Accent | colour | per-palette blue; a custom value applies to both modes |
| Font scale | 0.85× / 1.0× / 1.15× | 1.0× |
| Component radius | 0 / 2 / 4 px | 0 (hard edges) |
| HUD opacity | 0–100% | 90% |

Overriding a background or border automatically derives the secondary/inset/raised surfaces and subtle border for that mode; accent derives its soft and on-accent colours.

### Per-component overrides
Most components expose **Background**, **Border**, **Text color**, **Accent color**, **Radius** (`Theme` / `0` / `2` / `4`) and **Double border**; each component's HUD Editor settings show its exact list, plus extras such as ArmorItems' slot background, Minimap's map/compass/clock colours, or Hotbar's selected-slot border and background opacity. A colour override accepts `#RRGGBB` or `#RRGGBBAA`; clear it to `#00000000` to follow the theme again.

Overrides are stored on the component itself, so **switching light/dark keeps them**: the theme only changes the root tokens, the component's own colour stays until you reset it. A component can be double-outlined (outer 1px border plus an inner 1px line inset by 2px) to echo the classic modal.

Component settings live in the HUD Editor: open a component's settings popover, edit a value, and press Enter or click away to apply.

## Transparency and the game world
- In-game HUD, ESC/pause, chat, title, connecting and disconnected screens are **transparent overlays**; the game (or the native Minecraft screen) shows through around them.
- **ClickGUI is a full-screen paper desktop** by design; opening it covers the world with the theme's background and dither. The HUD Editor shares that desktop.
- `html`, `body` and `#app` are kept transparent; only theme surfaces paint colour.

## Installation
From the Marketplace, install **SystemBounce** under Themes, then run:

```
.client theme set systembounce
```

For a manual install, copy the contents of `dist/` into `LiquidBounce/themes/systembounce/` and run the same command. A client restart or `.client theme reload` picks up updates.

## Notes
- **Minimap entity markers** show the current target: LiquidBounce's Web theme API does not expose a list of nearby entities. The local player, heading, coordinates, compass, clock, grid and scanline are live. The client's native Minimap is still available in the HUD Editor.
- **Font scale** applies to the Web UI and HUD components; it does not change the native Java HUD's font size.
- **HUD opacity** applies to HUD component surfaces that use the shared HUD background token; per-component background overrides take precedence.
- Custom colour hex fields apply on Enter or blur; the picker applies immediately.
- Some client-native controls (for example the escape menu or chat) remain vanilla Minecraft; only the Web theme screens and HUD components are restyled.

## Compatibility
- LiquidBounce **0.43.0** / Minecraft **26.3** — tested end-to-end, including in-game.
- Built for LiquidBounce's Svelte theme system; no extra runtime dependencies.

## Credits
- Built on the [LiquidBounce default theme](https://github.com/CCBlueX/LiquidBounce-Theme) and the LiquidBounce theme and component APIs by [CCBlueX](https://github.com/CCBlueX).
- Design language and fonts inspired by [sakofchit/system.css](https://github.com/sakofchit/system.css) by Sakun Acharige (MIT). SystemBounce re-implements the styles; system.css code is not copied. Font licence: `public/fonts/SYSTEMCSS-LICENSE.txt`.
- Full source, architecture notes and issue reports are available from the source repository linked on this resource.

## Licence
GPL-3.0 — see the `LICENSE` file in the source repository, consistent with the LiquidBounce default theme this project builds on.
