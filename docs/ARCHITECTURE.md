# SystemBounce — 设计与后端契约

本文记录主题的内部契约：token 如何派生与切换、9 项全局设置如何保存、HUD 覆盖项如何与主题共存，以及它如何读写 LiquidBounce 的 REST / 事件接口。用户向文档见仓库根目录的 [`README.md`](../README.md)。

## 1. 单一数据源与生成链

```text
src/theme/theme-values.json        # 9 项设置的 name / type / value / choices / range / label / description
        │
        ├─ theme_config.ts ──► themeSchema / DEFAULT_THEME_SETTINGS / normalizeThemeSettings / deriveTokens / applyTheme
        ├─ scripts/sync-metadata.mjs ──► public/metadata.json 的 values（COLOR 十六进制 → 无符号 ARGB 整数）
        │                           └─► src/routes/hud/components.d.ts
        └─ public/components/*.json     # 21 个 HUD 组件的声明式 schema（组件自身的设置不在 theme-values 中）
```

- `npm run dev` / `npm run build` 之前由 `predev` / `prebuild` 自动执行 `sync-metadata`，所以 `metadata.json` 与 `theme-values.json` 不会漂移。
- `metadata.values` 的字段名是 `type`（后端 `JsonValueFactory` 的约定），不是 `valueType`。
- 组件 JSON 同理使用 `type`；颜色值为 ARGB 整数，`0` 表示“不覆盖、跟随主题”。
- `public/metadata.json` 的 `components` 必须与 `public/components/*.json` 一一对应；`Theme.loadComponents()` 按 `components/${name.lowercase()}.json` 拉取。

## 2. Token 体系

`theme_config.ts` 定义 19 个语义 token × 2 套主题（`LIGHT_TOKENS` / `DARK_TOKENS`）：

| 语义 | CSS 变量 | Light | Dark |
|---|---|---|---|
| 主背景 | `--sb-bg-primary` | `#f4efe1` | `#1c1c1e` |
| 次背景 | `--sb-bg-secondary` | `#e7e0ce` | `#252528` |
| 凹槽 / 轨道 | `--sb-bg-inset` | `#dcd4c0` | `#141416` |
| 悬浮 / 抬高 | `--sb-bg-raised` | `#fbf7ec` | `#2e2e32` |
| 主边框 | `--sb-border` | `#2a2823` | `#8f8a7e` |
| 次边框 / 分隔 | `--sb-border-subtle` | `#a79f8c` | `#4b4a47` |
| 文字 | `--sb-text` | `#201e1a` | `#ece6d6` |
| 弱文字 | `--sb-text-muted` | `#6c6556` | `#a49e8e` |
| 反色文字 | `--sb-text-inverse` | `#f7f2e6` | `#161616` |
| 强调 | `--sb-accent` | `#2b59d9` | `#8fa9ff` |
| 强调上的文字 | `--sb-accent-text` | `#fffdf6` | `#101322` |
| 强调浅底 | `--sb-accent-soft` | `#dbe3fb` | `#2a3350` |
| 危险 | `--sb-danger` | `#b3261e` | `#ff6f61` |
| 警告 | `--sb-warning` | `#9a6100` | `#e0b25c` |
| 成功 | `--sb-success` | `#2f7a37` | `#7dca86` |
| 硬阴影 | `--sb-shadow` | `#2a2823` | `#000000` |
| 遮罩 | `--sb-overlay` | `rgba(20,19,17,.55)` | `rgba(0,0,0,.65)` |
| 选区底 / 字 | `--sb-selection` / `--sb-selection-text` | accent / accent-text | 同左 |

`deriveTokens(settings, mode)` 先取该模式 token，再应用用户覆盖并派生：

- `lightBackground` / `darkBackground` → 覆盖该模式 `bgPrimary`，并按 `mixHex` 派生 `bgSecondary`（+6% 黑）/ `bgInset`（−5%）/ `bgRaised`（+5% 白），自动算出可用的 `textMuted` 等仍沿用 token。
- `lightBorder` / `darkBorder` → 覆盖该模式 `border`，`borderSubtle` 向 `bgPrimary` 混合 55%。
- `accent` → 两种模式都用同一强调色；`accentText` 按 `luminance` 自动取纸色/墨色，`accentSoft` 向该模式 `bgPrimary` 混合 78%。
- `componentRadius` → `--sb-radius`；`fontScale` → `--sb-font-scale`；`hudOpacity` → `--sb-hud-opacity`，并派生 `--sb-hud-bg` / `--sb-hud-bg-secondary` / `--sb-hud-bg-inset` / `--sb-hud-bg-raised`（`color-mix(... calc(opacity * 1%), transparent)`）。
- `applyTheme()` 只写 `<html>` 的 `data-sb-theme`、`color-scheme` 与上述 `--sb-*` 自定义属性；**不会重新挂载任何 Svelte 组件**。这保证主题切换时组件状态、拖拽位置和覆盖项全部保留。

亮暗两套色彩不是简单反相：亮色是暖纸 + 深墨线（边框比文字略浅），暗色是深炭 + 中灰边框 + 米白文字；强调色在亮色为钴蓝、暗色为柔和的浅蓝。`--sb-titlebar-*`、`--sb-selection*` 都由 token 组合，所以全局背景/边框覆盖也会同步影响标题栏与选区。

## 3. 全局设置（9 项）

| key | 后端 leaf | 类型 | 默认 | 说明 |
|---|---|---|---|---|
| `themeMode` | `ThemeMode` | CHOOSE | `auto` | `auto` \\| `light` \\| `dark`；`auto` 跟随 `prefers-color-scheme` 并监听变化 |
| `lightBackground` | `LightBackground` | COLOR | `#f4efe1` | 仅亮色主背景；派生出亮色次级表面 |
| `lightBorder` | `LightBorder` | COLOR | `#2a2823` | 仅亮色主边框 |
| `darkBackground` | `DarkBackground` | COLOR | `#1c1c1e` | 仅暗色主背景 |
| `darkBorder` | `DarkBorder` | COLOR | `#8f8a7e` | 仅暗色主边框 |
| `accent` | `Accent` | COLOR | `#2b59d9` | 全局强调色（两种模式共用） |
| `fontScale` | `FontScale` | CHOOSE | `1.0` | `0.85` / `1.0` / `1.15` |
| `componentRadius` | `ComponentRadius` | CHOOSE | `0` | `0` / `2` / `4`（默认直角） |
| `hudOpacity` | `HudOpacity` | INT 0–100 | `90` | HUD 面板背景不透明度（%） |

存储与同步（`src/theme/theme_store.ts`）：

1. **读**：`GET /api/v1/client/theme/systembounce` → `ReadOnlyThemeSerializer` 返回的 `settings` 是扁平 camelCase 对象，颜色为带符号 32 位 ARGB 整数。`normalizeThemeSettings()` 做兼容与夹取；`initTheme()` 在 `App.svelte` 挂载时调用一次。
2. **写**：没有独立的主题写接口。主题值属于 `ModuleHud` 的 `Themes` 组：`persistThemeSettings()` 先 `GET /api/v1/client/modules/settings?name=HUD`，在 `root.value → "Themes" → group` 中按 leaf 名（`ThemeMode`、`LightBackground`……大小写不敏感）定位并修改 `leaf.value`，再 `PUT` 整个 HUD 设置对象。颜色写回时转成有符号 32 位整数；找不到主题组会抛出 `HUD theme settings are not available yet...`，由 Theme 面板显示提示。
3. **事件**：`Value.set` 会触发 `valueChanged`；store 监听后若 `value.name` 属于 `THEME_SETTING_NAMES` 就 debounce 重新 `GET theme` 同步。因此客户端原生 HUD 设置面板里改了同一个值，Theme 面板也会跟随；自身保存后也会通过 REST 回读一次（不产生写循环）。
4. **即时预览**：颜色选择器拖动 / 滑杆拖动时调用 `previewThemeSettings()` 只更新 store 与 CSS 变量；松手后 `updateThemeSettings()` 才 `PUT`。`resetThemeSettings()` 写回全部默认值（Theme 面板里有二次确认）。
5. **失败处理**：写入失败时 `themeSyncError` 非空，Theme 面板显示错误条且不静默丢失；本地即时值仍保留，下一次成功写入或重置会清除错误。

实现细节：`theme_store.ts` 使用模块级 `initialized` 防重复初始化；`matchMedia` 变化只在 `themeMode === "auto"` 时重算；`App.svelte` 挂载时调用 `initTheme()`，`ThemeTab.svelte` 也会确保初始化并调用 `refreshThemeSettings()`。`spaceSeperatedNames` / `convertToSpacedString` 保持从 `theme_config.ts` 导出，供 ArrayList/KeyBinds 继续使用。

## 4. HUD 组件覆盖机制

- `src/theme/component_style.ts`：`componentStyleAttr(settings, options)` 读取组件 `settings`（camelCase）并返回内联 CSS 自定义属性串：
  - 默认 `bg: "background"`、`border: "border"`、`accent: "accentColor"`、`radius: "radius"`、`doubleBorder: "doubleBorder"`、`text: false`；可按组件改键名（如 Text 用 `text: "color"`，Minimap 用 `bg: "mapBackground"` / `accent: "entityDot"`，ArmorItems 用 `bg: "slotBackground"` 单独取槽位底色）。
  - ARGB 值的 alpha 字节为 `0`（如 `0x00000000`）或非数字时视为“未覆盖”，不输出变量。
  - `radius`: `"Theme"` → 不覆盖（跟随 `--sb-radius`）；`"0"/"2"/"4"` → `--sb-comp-radius: Npx`。
  - `doubleBorder: true` → `--sb-comp-inner: inset 0 0 0 2px var(--sb-comp-bg, var(--sb-hud-bg)), inset 0 0 0 3px var(--sb-comp-border, var(--sb-border))`，在 1px 外框内再形成一条内轮廓（内缩 2px 的第二条边）。
  - 输出：`--sb-comp-bg` / `--sb-comp-border` / `--sb-comp-text` / `--sb-comp-accent` / `--sb-comp-radius` / `--sb-comp-inner`；未覆盖的变量不输出。
- 组件 CSS 一律写 `var(--sb-comp-bg, var(--sb-hud-bg))`、`var(--sb-comp-border, var(--sb-border))`、`var(--sb-comp-text, var(--sb-text))`、`var(--sb-comp-radius, var(--sb-radius))`、`var(--sb-comp-accent, var(--sb-accent))`、`box-shadow: var(--sb-comp-inner, none)`（或与硬阴影合并）。
- **优先级**：组件内联 `--sb-comp-*` > 根级 `--sb-*`（主题 token / 全局覆盖）> 组件样式回退。切换亮暗只改根级变量，内联覆盖原样保留；覆盖项随组件设置持久化在服务端，刷新/重开客户端仍在。
- 组件根 `style` 里可能还有位置/布局变量（如 ArmorItems 的 `--sb-armor-columns`、Minimap 的尺寸）；`componentStyleAttr()` 返回的是属性串，用 `style={overrideStyle}` 或拼进现有 style 均可，不要覆盖已有布局变量。
- 21 个组件均导出 `settings: Record<string, any> = {}`；`Hud.svelte` 为每个分支传 `settings={c.settings}`（Text/Image/Minimap 还传 `componentId`，Inventory 系列传 `rowLength`/`getRenderedStacks`）。
- **每组件标准覆盖项**：`Background`、`Border`、`TextColor`（Text 为 `Color`）、`AccentColor`、`Radius`（`Theme/0/2/4`）、`DoubleBorder`（false）。特殊项见 README 的组件表（ArrayList `Order`/`ShowTags`/`ShowAccentBar`、TargetHud `HealthColor`、ArmorItems `SlotBackground`/`DurabilityColor`、Minimap 地图/实体/指南针/时钟、BlockCounter `IconPosition`、Hotbar `SelectedBorder`/`SelectedBackground`/`BackgroundOpacity`、Inventory `SlotBackground`/`SlotDivider`、Watermark `Font` 等）。
- **ArrayList 行宽**：条目不再共用整块底板，每个 `.module` 行 `width: fit-content`，把 `Background`/`Border`/`Radius`/`DoubleBorder`/`AccentColor` 都落在行本身；根 `.arraylist` 仅保留排版（`align-items: flex-end`，左对齐时 `flex-start`；`gap: 2px`）。这样 `Background`/`Border` 的用户覆盖仍作用于每一条，且 `--sb-comp-inner` 双层边框出现在每条上（不再有整块外框）。测宽排序与 `--sb-font-scale` 不变。

### Minimap 的数据边界

Web API 只提供当前玩家（`clientPlayerData` + `playerData`）、当前目标（`targetChange` / `target`）与光标命中（`getCrosshairData`）；**没有附近实体列表**。因此自绘 Minimap 的 `EntityDot` 当前用于“当前目标”标记（按目标相对坐标投影到雷达边缘/内部），`ShowEntities` 控制是否绘制；玩家箭头、旋转、缩放、网格、坐标、指南针（N/E/S/W）、时钟、帧/区块读数均完整实现。原生 Java Minimap 仍可在 HUD Editor 的 Additional Components 中使用。若后续事件提供实体列表，只需在 `Minimap.svelte` 的 `entityMarkers` 派生处追加。

## 5. 字体

- `public/fonts/`：`ChicagoFLF.ttf`、`Monaco.ttf`（system.css 来源，MIT，见 `SYSTEMCSS-LICENSE.txt`）、`ChiKareGo2.ttf`、`FindersKeepers.ttf`。
- `metadata.fonts` 列出 4 个 ttf；客户端 `FontManager` 只加载这里列出的字体。`metadata.nativeFont = "Monaco Regular"` 必须匹配 AWT 解析出的 family 名（`Monaco.ttf` 的 name ID 4 为 `Monaco Regular`）。
- 从 system.css 拿到的 Monaco 是 macOS 风格 1024 upem 字体，直接放进浏览器会比其他字小约 1/3；仓库内的 `Monaco.ttf` 已通过 `head.unitsPerEm = 683` 归一化（其余字形坐标不变，字体名 `Monaco` / `Monaco Regular` 不变），所以 Web 与客户端原生 13px 视觉大小一致。`ChicagoFLF` 保持 1000 upem。
- CSS 族名：`--sb-font-display: "ChicagoFLF", "Chicago", "Monaco", monospace`；`--sb-font-mono` / `--sb-font-body`: `"Monaco", "ChicagoFLF", monospace`；`--sb-font-kare` / `--sb-font-finder` 为可选点缀。
- `fontScale` 通过 `calc(Npx * var(--sb-font-scale))` 作用于 Web 界面；客户端原生绘制只认 `nativeFont`，不跟随 `fontScale`。

## 6. 点击 / 菜单的 system.css 语言

- 窗口 / 模态：title bar（caption 用 display 字体、右侧 close box、racing stripes）+ 硬边框 + 内嵌双线（`inset 0 0 0 2px bg, inset 0 0 0 3px border`）+ `6px 6px 0` 硬阴影；其余面板 1px 边框 + 2–4px 硬阴影；圆角 0。
- ClickGUI 面板：标题栏 = 图标方块 + 大写标题 + 模块数 + 条纹 + 折叠按钮；搜索框、模块行、开关、滑块、选择器、HUD Editor 侧栏全部采用方角、1px 边框、硬阴影；hover 用 `--sb-bg-raised`，选中用 `--sb-accent` / `--sb-accent-soft`。
- HUD Editor：DraggableComponent 增加标题条（组件名 + 移除/设置方框）；设置浮层是独立小窗口（标题栏 + 关闭框 + 可滚动设置区），组件 `Radius`、`DoubleBorder` 直接可见；空组件不渲染。
- 菜单：Title 主按钮、Multiplayer/AltManager/Singleplayer/ProxyManager、BasicMenu 模态、搜索/输入/下拉均改为方角硬件风格；白色图标放在 accent/danger/raised 色块上以保证浅色主题可读；MOTD/物品/账号等**数据**颜色通过 `TextComponent` 的 `adaptNeutrals` 选项映射到主题文字色（默认关闭以保持原样）。
- **窗口透明 / 原生屏幕**：CEF 是透明窗口，**根层级必须透明**——`index.html` 内联样式把 `html, body` 与 `#app` 设为 `background: transparent`（只给 `body` 去背景而漏掉 `html`，曾导致 HUD 下看不到世界、ESC/聊天只剩纯色；`audit` 有回归断言）。纸面底只加在路由容器：`.menu` 的 `.menu` 元素（只包 `/title`、`/multiplayer`、`/altmanager`、`/singleplayer`、`/proxymanager`）与 `/clickgui` 的遮罩（不透明纸面 + dither，刻意做成“纸面桌面”，原版默认是 `black 60%` 半透明；如需透出世界改 `TabbedClickGui.svelte` 的 `.clickgui` 背景即可）。`/disconnected`、`/connecting`、`/basicmenu`、`/inventory`、`/hud`、`/none` 透明，让 CEF 下方的原生 Minecraft 屏幕（如 `DisconnectedScreen` 的“无法连接到服务器”与按钮）透出；`/browser` 自带底。HUD Editor 的 `/hud` 路由同样透明，不遮挡游戏画面。
- **菜单字号 / 缩放**：保留默认主题的 `zoom` 断点（`≤1366×1100 → 0.8`、`≤1200×700 → 0.5`、`≤540 → 0.4`），但恢复 System 6 的基数（搜索 19、列表标题 20、副标题 15、标签 14、按钮 18–20、账号名 20、主按钮 29、Modal 标题 18、设置标签 18–19），在 1920×1051 实机（0.8 zoom）下有效约 15–23px；HUD 组件保持 8–14px 的紧凑量级，`--sb-font-scale` 作用在两者之上。
- 动效只对 `transform` / `opacity` / 颜色过渡，≤ 180ms ease-out；`prefers-reduced-motion` 下全局关闭；无 `backdrop-filter`、无模糊阴影、无霓虹 glow。

## 7. 与真实 LiquidBounce 的契约（源码依据）

本仓库在无 Minecraft/LiquidBounce 环境的条件下完成；以下接口依据客户端源码（`ThemeManager`、`ReadOnlyThemeSerializer`、`ModuleHud`、`JsonValueFactory`、`Theme.loadComponents`、`ComponentSettings` 等）与 `tools/preview-server.mjs` 的 mock 端到端验证：

| 用途 | 请求 / 事件 | 说明 |
|---|---|---|
| 读主题设置 | `GET /api/v1/client/theme/{id}` | `settings` 扁平 camelCase；颜色为有符号 int；`name` 为显示名（`SystemBounce`） |
| 读 HUD 配置树 | `GET /api/v1/client/modules/settings?name=HUD` | `root.value → "Themes" → group("Systembounce") → leaves`；group 以 `metadata.id.capitalize()` 命名 |
| 写主题设置 | `PUT /api/v1/client/modules/settings?name=HUD`（整棵 HUD 设置树） | leaf 名低驼峰（`ThemeMode`、`LightBackground`…） |
| 主题设置外部变化 | `valueChanged` 事件（`Value.set`） | 过滤 `THEME_SETTING_NAMES`，debounce 后重新 GET |
| 组件设置 | `GET/PUT /api/v1/client/components/{name}/settings` | 组件级覆盖持久化；`Hud.svelte` 读 `getComponents(id)` 的 `settings` |
| 组件开关 / 增删 | `addComponent` / `setComponentSettings` / `componentCatalog` / 组件 `enabled` | HUD Editor 原有逻辑不变 |
| 加载组件 | `GET /api/v1/client/theme/{id}` → `components` → `public/components/<lower>.json` | `Theme.loadComponents()` 在客户端侧解析；重复组件名会抛错 |
| 玩家 / 目标 | `getClientInfo`、`getGameWindow`、`getCrosshairData`、`getModuleSettings`、`targetChange`、`clientPlayerData` | 见 `src/integration/rest.ts`、`ws.ts`、`src/routes/hud/player.ts` |
| 字体 | `metadata.fonts` + `nativeFont` | 客户端按 `FontFace.name` 注册；`nativeFont` 必须精确等于 AWT family 名 |

**实机状态（2026-12-23）**：用户已在 HMCL 的 LiquidBounce 中加载 `systembounce`，确认主题可加载并能进入菜单/HUD；实测反馈的“断连页原生文案/按钮被遮”和“菜单文字偏小”已修复并重装（详见 README §9）。仍建议在实机上复核一次：原生 HUD 设置面板与 Theme 面板的双向同步、跨重启持久化、`nativeFont: "Monaco Regular"` 的实际字形与原生 HUD 文本、原生 Minimap 与 Web Minimap 共存。mock 预览覆盖了与本仓库代码直接相关的 HTTP/WS 形状与交互；若真实客户端字段有差异，优先检查 `src/theme/theme_store.ts` 的 `findThemeGroup()` 与 `persistThemeSettings()`，以及 `src/integration/rest.ts` 的接口路径。

## 8. 预览工具

`tools/preview-server.mjs` 是零依赖 Node 服务：静态托管 `dist/` + mock `/api/v1`（主题、HUD 设置、组件目录/设置、模块、玩家/目标、外壳、收藏、协议、资源） + 原生 WebSocket（`/ws`，手工帧编码）。它不依赖真实客户端，用于 `npm run qa:*` 与截图。mock 状态是内存态，重启即重置；`/api/v1/preview/*` 是仅预览用的控制接口（切换 screen、themeMode、重置、加亮、清除覆盖等），真实客户端没有这些接口。`tools/qa/*.mjs` 使用 `playwright-core` + 本机 Chromium，`SB_BASE` / `SB_QA_OUT` / `CHROME_PATH` 可覆盖。`qa:menus` 对 `/disconnected` 会注入模拟原生 MC 层（文字 + 两个按钮），验证透明叠层；`/clickgui` 下 menu 路由不渲染 `.menu`，所以菜单底不干扰 ClickGUI 的纸面遮罩。`qa:shots` 另注入假世界层验证 HUD 透明与 `html/body/#app` 背景透明。

## 9. 验证清单

- `npm run build`：Vite 6，`build.target: "esnext"`、`minify: false`（规避 Windows 上 esbuild 压缩临时文件被锁定；见 README §7）。
- `npm run check`：svelte-check 0 errors / 0 warnings。
- `npm run audit`：61 项结构与硬编码色检查（`scripts/audit.mjs`）。
- `npm run qa:theme` / `qa:hud` / `qa:shots` / `qa:menus`：mock 端到端交互与截图；当前全部通过且无 console error / 4xx。`qa:menus` 覆盖标题页、多人列表（亮/暗）、AltManager（亮/暗）、账户快捷切换、单人（亮/暗）、代理与断连叠层（注入模拟原生层；`27/28`）。
- 截图：`docs/screenshots/` 共 29 张；`docs/screenshots/19-armor-slot-background.png` 由 ArmorItems 专项校验生成，`03/04` 为 HUD 叠在注入的假世界上的效果，`27/28` 的断连页叠层为 mock 注入原生层后的效果。
- 实机：`dist` 已重装到用户 HMCL 的 LiquidBounce `themes/systembounce`（旧版备份 `_qa/backup-real/systembounce-before-scale`）；用户 `.client theme reload` 后复核断连页与菜单字号。
