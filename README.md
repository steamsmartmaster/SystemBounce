# SystemBounce

> *A LiquidBounce Apple's System OS theme that ran from 1984–1991.*

> 给 LiquidBounce 的一套 **System 6 / system.css** 风格主题：暖纸与墨线、深炭与米白、硬边框与双层轮廓、等宽字体与工具面板式的秩序。  
> 单色基底，双向延展；所有颜色、边框、字体与密度都通过 CSS 自定义属性与声明式设置暴露。

- **主题 ID**：`systembounce` · **名称**：`SystemBounce` · **版本**：`1.0.0`
- **框架**：Svelte 5 + Vite（无 Tailwind / Bootstrap / React / Vue）
- **HUD 组件**：21 个（20 个内置 + 自绘 `Minimap`），全部接入 HUD Editor 的添加/移除、拖拽吸附与设置面板
- **主题设置**：`ThemeMode` / `LightBackground` / `LightBorder` / `DarkBackground` / `DarkBorder` / `Accent` / `FontScale` / `ComponentRadius` / `HudOpacity`
- **字体**：`Monaco Regular`（`nativeFont`，客户端原生绘制）/ `ChicagoFLF` / `ChiKareGo2` / `FindersKeepers`（Web 界面）

![ClickGUI · light](docs/screenshots/01-clickgui-light.png)

| | |
|---|---|
| ![ClickGUI · dark](docs/screenshots/02-clickgui-dark.png) | ![HUD · light](docs/screenshots/03-hud-light.png) |
| ![Theme 面板 · dark](docs/screenshots/09-theme-custom-dark.png) | ![HUD Editor](docs/screenshots/12-hud-editor.png) |
| ![组件覆盖 · 暗色下保留](docs/screenshots/15-hud-override-dark.png) | ![ArmorItems 槽位背景](docs/screenshots/19-armor-slot-background.png) |
| ![断连页 · 原生屏幕透出](docs/screenshots/27-disconnected-overlay-light.png) | ![多人列表 · 暗色](docs/screenshots/24-multiplayer-dark.png) |

更多截图见 [`docs/screenshots/`](docs/screenshots/)；token 派生、设置持久化与后端契约见 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)。

---

## 1. 快速开始

### 1.1 开发（实时加载）

```bash
npm install
npm run dev          # Vite → http://localhost:5173/
```

启动 LiquidBounce，然后在客户端执行：

```text
.client theme set http://localhost:5173/
```

保存任意 `.svelte` / `.scss` 后页面热更新；主题设置与 HUD 布局走客户端 REST + WebSocket（见 §6）。

### 1.2 构建与安装

```bash
npm run build        # 产物在 dist/（含 metadata.json、components/、fonts/、assets/）
```

将 `dist/` 复制到 LiquidBounce 的 themes 目录，并重命名为主题 ID：

```text
<LiquidBounce 目录>/themes/systembounce/     ← dist 的内容（index.html、metadata.json、assets/、components/、fonts/ …）
```

然后在客户端执行：

```text
.client theme set systembounce
```

> 也可以保留目录名 `systembounce` 之外的名称；LiquidBounce 以 `metadata.json` 的 `id` 作为主题标识与设置持久化键。
> 主题文件夹位置以客户端 `ThemeManager.themesFolder` 为准；在默认安装中通常是 LiquidBounce 目录下的 `themes/`。

### 1.3 本地预览（不启动 Minecraft）

仓库自带一个**仅用于视觉与交互验收的 mock 客户端**（`tools/preview-server.mjs`）：

```bash
npm run preview:server     # http://127.0.0.1:4173
```

它模拟了 LiquidBounce 的主题 / 组件 / 模块 / 玩家 / 服务端 / 世界 / 按键 / 聊天等 REST 与 WebSocket 接口，并提供以下调试入口：

| 入口 | 作用 |
|---|---|
| `POST /api/v1/preview/screen` `{name:"clickgui"\|"hud"\|"title"\|…}` | 切换当前屏幕（`hud` 为覆盖层，需先用 `clickgui` + 顶部 `HUD EDITOR` 标签进入编辑器） |
| `POST /api/v1/preview/theme` `{themeMode,accent,fontScale,componentRadius,hudOpacity}` | 从外部切换主题设置 |
| `POST /api/v1/preview/component` `{id,enabled,settings}` | 打开/关闭组件或覆盖其设置 |
| `GET /api/v1/preview/state` | 查看 mock 的完整状态（主题、组件、对齐、覆盖值等） |

访问 `http://127.0.0.1:4173/#/title` 可看菜单界面；`#/clickgui` 进入 ClickGUI；HUD 编辑器通过顶部第二个标签 `HUD EDITOR` 进入，`THEME` 是第三个标签。

**QA 脚本**（Playwright，`playwright-core` 已在 devDependencies 中；需自备 Chromium/Chrome）：

```bash
# 先启动 mock 服务；如浏览器不在默认位置，设置 CHROME_PATH
npm run preview:server
npm run qa:theme       # Theme 标签：亮/暗/自定义强调色/字号/圆角/透明度/重置/持久化
npm run qa:hud         # HUD Editor：添加、展开设置、背景/边框覆盖、亮暗切换保留、重置、移除、拖拽
npm run qa:shots       # HUD + ClickGUI 亮/暗截图
npm run qa:menus       # 标题/多人/账户/单人/代理菜单亮/暗截图
```

可用环境变量：`SB_BASE`（服务地址）、`SB_QA_OUT`（截图目录，默认 `_qa/out`）、`CHROME_PATH`（浏览器可执行文件）。

---

## 2. 设计基准：把 system.css 的“可覆盖的复古秩序”映射到 LiquidBounce

| system.css 语言 | SystemBounce 中的落点 |
|---|---|
| System 6 单色哲学 | 两个完整 token 集：light 为“暖纸 + 深墨”，dark 为“深炭 + 米白”。不是把黑白简单反相，而是重新安排层级、边框与强调色的明度关系。 |
| 窗口 / 对话框的硬边框 | 所有 HUD 面板、ClickGUI 模块、菜单窗口默认 `1px solid var(--sb-border)`；圆角默认 0，仅按 `ComponentRadius` 或组件覆盖允许 0/2/4px。禁止 blur/glow/glass。 |
| 模态 `outer-border` / `inner-border` 双层轮廓 | 所有组件可开 `DoubleBorder`：外 `1px var(--sb-border)` + 内缩 2px 的第二条 1px 线，以 `box-shadow` 内嵌实现（不是外发光）。ClickGUI 模态、TargetHud 等强调容器默认/可选启用。 |
| title bar（close box + caption + racing stripes） | ClickGUI 面板标题栏、HUD Editor 组件设置浮层、菜单 Modal、Theme 面板窗口均使用：方形 close box + 大写 caption + 横向条纹。 |
| 顶部菜单栏横跨 | ClickGUI 顶部三标签（`CLICKGUI` / `HUD EDITOR` / `THEME`）与菜单顶栏使用同一条 1px 墨线 + 硬阴影；“工具面板”而非圆角卡片堆叠。 |
| “Most styles can also be overwritten” | 颜色、边框、字体缩放、圆角、HUD 不透明度全部定义为 `--sb-*` 变量；每个 HUD 组件再暴露 `--sb-comp-*` 覆盖层；切换主题只替换根级变量。 |
| Chicago / Monaco / Geneva 字体气质 | 显示层 `ChicagoFLF`（标题、标签、按钮、HUD 标题）；正文与数值 `Monaco`（经 upem 归一化，12–16px 可读）；`ChiKareGo2`、`FindersKeepers` 以字体资源随包附带。 |
| 低留白、紧凑工具感 | HUD 组件内部 padding 4–8px；ClickGUI 面板与菜单收敛字号/间距，不使用现代大留白或大圆角。 |

配色 token（`src/theme/theme_config.ts` 的 `LIGHT_TOKENS` / `DARK_TOKENS`，两边一一对应，共 19 项）：

| Token | Light | Dark | 用途 |
|---|---|---|---|
| `bgPrimary` | `#f4efe1` | `#1c1c1e` | 主面板 / 标题栏 / HUD 纸面或炭面 |
| `bgSecondary` | `#e7e0ce` | `#252528` | 次要面板、槽位、分组 |
| `bgInset` | `#dcd4c0` | `#141416` | 内嵌区域、输入框、凹陷槽 |
| `bgRaised` | `#fbf7ec` | `#2e2e32` | 抬升项、hover、亮纸片 |
| `border` | `#2a2823` | `#8f8a7e` | 主边框（深灰墨线 / 中灰墨线，均非纯黑纯白） |
| `borderSubtle` | `#a79f8c` | `#4b4a47` | 分隔线、次边框、网格 |
| `textPrimary` | `#201e1a` | `#ece6d6` | 正文（墨黑 / 米白，非纯白） |
| `textMuted` | `#6c6556` | `#a49e8e` | 说明、副标题、占位符 |
| `textInverse` | `#f7f2e6` | `#161616` | 强调色块上的字 |
| `accent` | `#2b59d9` | `#8fa9ff` | 选中、焦点、强调；默认各模式独立，用户自定义后两模式共用 |
| `accentText` | `#fffdf6` | `#101322` | accent 底上的文字 |
| `accentSoft` | `#dbe3fb` | `#2a3350` | 选中行、浅强调底 |
| `danger` | `#b3261e` | `#ff6f61` | 错误 / 移除 / 低耐久 |
| `warning` | `#9a6100` | `#e0b25c` | 警告 / 中耐久 |
| `success` | `#2f7a37` | `#7dca86` | 成功 / 在线 / 高耐久 |
| `shadow` | `#2a2823` | `#000000` | 硬偏移阴影（`2px 2px 0` 等） |
| `overlay` | `rgba(20,19,17,.55)` | `rgba(0,0,0,.65)` | 模态遮罩 |
| `selection` / `selectionText` | `#2b59d9` / `#fffdf6` | `#8fa9ff` / `#101322` | 文本选区 |

**亮暗切换**：`theme_store` 解析 `themeMode`（`auto` 跟随 `prefers-color-scheme`），把最终 token 写入 `<html>` 的 `data-sb-theme` 与 `--sb-*` 变量；不重新挂载任何组件。`index.html` 有首屏内联回退，避免加载前闪白/闪黑。

---

## 3. 主题设置（9 项，亮暗独立默认 + 实时预览）

入口：**ClickGUI → 顶部 `THEME` 标签**（System 6 控制面板窗口），或原生 **HUD → Themes → Systembounce**（两处编辑同一组值）。

| 设置（Theme 面板） | 后端 key / metadata name | 类型 | 默认值 | 说明 |
|---|---|---|---|---|
| Theme Mode | `themeMode` / `ThemeMode` | CHOOSE `auto\|light\|dark` | `auto` | 根级变量切换；auto 跟随系统 |
| Light · Background | `lightBackground` / `LightBackground` | COLOR | `#f4efe1` | 亮色主背景（纸色） |
| Light · Border | `lightBorder` / `LightBorder` | COLOR | `#2a2823` | 亮色主边框（墨线） |
| Dark · Background | `darkBackground` / `DarkBackground` | COLOR | `#1c1c1e` | 暗色主背景（深炭） |
| Dark · Border | `darkBorder` / `DarkBorder` | COLOR | `#8f8a7e` | 暗色主边框（中灰） |
| Accent | `accent` / `Accent` | COLOR | `#2b59d9` | 保持默认时亮/暗各用自己的 accent；修改后两个模式都使用该值（面板内有提示与逐项 reset） |
| Font Scale | `fontScale` / `FontScale` | CHOOSE `0.85\|1.0\|1.15` | `1.0` | 写入 `--sb-font-scale`；组件字号用 `calc(Npx * var(--sb-font-scale))` |
| Component Radius | `componentRadius` / `ComponentRadius` | CHOOSE `0\|2\|4` | `0` | 写入 `--sb-radius`；组件仍可单独覆盖 |
| HUD Opacity | `hudOpacity` / `HudOpacity` | INT `0–100` | `90` | 写入 `--sb-hud-opacity`，派生 `--sb-hud-bg` / `--sb-hud-bg-secondary`（`color-mix` 混入透明） |

派生规则：用户覆盖 `lightBackground`/`darkBackground` 时，该模式的 `bgSecondary` / `bgInset` / `bgRaised` / `titlebar` 从主背景按固定比例混出；覆盖 `lightBorder`/`darkBorder` 时派生 `borderSubtle`；覆盖 `accent` 时派生 `accentSoft` / `accentText`。默认值未改动时直接使用 §2 的完整 token 表。

**保存与同步**

- Theme 面板中的每次修改先即时写入本地 CSS 变量（`previewThemeSettings`），随后 `updateThemeSettings` 经 `PUT /api/v1/client/modules/settings?name=HUD` 写回 `HUD → Themes → Systembounce` 对应叶值（仅改变化项）；`Reset` 需要二次确认（`Confirm reset`），恢复全部默认并写回。
- 若真实后端写回不可用（例如纯预览/未登录环境），面板显示 `Saved locally · client sync unavailable`，主题仍在本会话内生效。
- 原生 HUD 设置面板修改这些值时会触发 `valueChanged`，`theme_store` 重新 `GET /api/v1/client/theme/systembounce` 同步回来，因此两个入口不会互相覆盖。
- 切换 `themeMode`/改 token **不会**重置任何组件级覆盖：覆盖写入组件根节点的内联 `--sb-comp-*`，主题切换只改变根级回退值。

---

## 4. HUD 组件

命名与注册遵循默认主题约定：`public/components/<name.lowercase()>.json` 定义 `name` / `description` / `enabled` / `singleton` / `alignment` / `values[]`；`metadata.components` 列出全部 21 个；`Hud.svelte` 按 `c.name` 分派到对应 Svelte 组件并统一传入 `settings`。

**所有组件共用的覆盖项**（Flat 顶层，出现在 HUD Editor 设置浮层中；`0x00000000` = 跟随主题）：

| 设置 | 类型 | 默认 | 说明 |
|---|---|---|---|
| Background | COLOR | `#00000000` | 面板背景覆盖 → `--sb-comp-bg` |
| Border | COLOR | `#00000000` | 边框覆盖 → `--sb-comp-border` |
| TextColor | COLOR | `#00000000` | 文字覆盖 → `--sb-comp-text`（`Text` 用 `Color`，`Image`/`Hotbar` 不适用） |
| AccentColor | COLOR | `#00000000` | 强调/选中覆盖 → `--sb-comp-accent` |
| Radius | CHOOSE `Theme/0/2/4` | `Theme` | 单独圆角；`Theme` 跟随全局 `ComponentRadius` |
| DoubleBorder | BOOLEAN | `false` | 内缩 2px 的第二条 1px 边框（`--sb-comp-inner`） |

### 4.1 核心 10 组件与必需自定义项

| 组件 | 实现 | 必需自定义项（均已暴露） | 其他设置 / 说明 |
|---|---|---|---|
| **ArrayList** | `elements/ArrayList.svelte` | Background、Border、TextColor、`Order`（Ascending/Descending，排序方向）、`ShowTags`（是否显示后缀） | `ItemAlignment`、`AccentColor`、`ShowAccentBar`、Radius、DoubleBorder；**每行是独立硬边框条，背景/边框宽度贴合该行文字 + 后缀实际长度**（右对齐时右缘齐平、左缘呈阶梯；左对齐相反），条目间 2px 间隙，无整块宽底板；按实际渲染宽度排序，测宽使用 ChicagoFLF + Monaco，等待 `document.fonts.ready`；保留 `$spaceSeperatedNames` 与 `convertToSpacedString` |
| **TargetHud** | `elements/targethud/TargetHud.svelte` | Background、Border、`HealthColor`、TextColor、`Radius` | AccentColor、DoubleBorder；血量/吸收条使用 token 与覆盖色；头像优先皮肤接口、失败回退 Steve；保留原有目标名称/血量/距离/护甲/状态图标 |
| **ArmorItems** | `elements/ArmorItems.svelte` | `Background`（面板）、`SlotBackground`（槽位）、`Border`、`DurabilityColor`（耐久条） | `Layout`（Vertical/Horizontal）、TextColor、AccentColor、Radius、DoubleBorder；耐久条默认 `--sb-success` 绿、低耐久切换 `--sb-danger` 红，可被 `DurabilityColor` 覆盖 |
| **Minimap** | `elements/minimap/Minimap.svelte` | `MapBackground`、`Border`、`EntityDot`、`CompassColor`、`ClockColor` | `TextColor`、`ShowEntities`、`ShowCompass`、`ShowClock`、`ShowCoords`、`Size`、`Zoom`、`Rotation`、Radius、DoubleBorder；自绘 System 6 雷达式面板（坐标/朝向箭头/刻度/罗盘/时钟/目标标记/网格） |
| **BlockCounter** | `elements/BlockCounter.svelte` | Background、Border、TextColor | `IconPosition`、AccentColor、Radius、DoubleBorder；数字等宽、ICON/方块计数排版 |
| **Hotbar** | `elements/hotbar/HotBar.svelte` | `SelectedBorder`（选中槽位边框）、`BackgroundOpacity`（背景不透明度 0–100） | Background、Border、`SelectedBackground`、Radius、DoubleBorder；生命/吸收/护甲/饥饿/经验条保留，颜色走 token；选中槽使用独立边框与底色覆盖 |
| **Inventory** | `elements/inventory/GenericPlayerInventory.svelte` | Background、Border、`SlotDivider`（槽位分隔线） | `SlotBackground`、TextColor、AccentColor、Radius、DoubleBorder；复用同一实现渲染 `CraftingInventory`、`EnderChestInventory`；9×3 物品格 + 热键栏 |
| **Text** | `elements/Text.svelte` | `Size`（字号，默认 14，范围 1–100 px）、`Color`、Background、Border、`Align`（Left/Center/Right） | `Text`（支持 `{username}`）、`Font`（可填 `Monaco` / `ChicagoFLF` / `ChiKareGo2` / `FindersKeepers`，其他值回退正文等宽字体）、`Decorations`（粗/斜/下划线/删除线）、`Shadow`、`Glow`、Radius、DoubleBorder；可多次添加（非 singleton） |
| **Image** | `elements/Image.svelte` | Background、Border、`Scale`（缩放比例，默认 1，范围 0–10） | `Source`（URL 或组件文件选择）、`Opacity`（0–100）、Radius、DoubleBorder；可多次添加；未设置有效来源时不渲染面板 |
| **Watermark** | `elements/Watermark.svelte` | TextColor、Background、Border、`Font` | AccentColor、Radius、DoubleBorder；`SystemBounce` 标识 + 版本号 + `SYSTEM 6` 标语；`Font` 切换 display/mono |

### 4.2 其余 11 个内置组件（同样接入统一 token 与覆盖层）

| 组件 | 要点 |
|---|---|
| **Notifications** | Background/Border/TextColor/AccentColor；`Severities` 过滤；标题栏关闭框 + 严重度色块；堆叠进入/离开仅 opacity + translate |
| **Scoreboard** | `Show`、`ReplaceRegex`/`ReplaceWith` 文本改写；MC 颜色码 → 语义 token 映射（暗色可读）；Background/Border/TextColor/AccentColor |
| **InventoryStatistics** | 物品统计网格；`Items`/`ShowEmpty`/`RowLength`；Background/Border/TextColor/AccentColor |
| **CraftingInventory** | 复用 `GenericPlayerInventory`，`title="Crafting"`，2×2+结果；具备完整覆盖项 |
| **EnderChestInventory** | 复用 `GenericPlayerInventory`，`title="Ender Chest"`；具备完整覆盖项 |
| **Effects** | 药水效果列表 + 剩余时间；Background/Border/TextColor/AccentColor；使用 `StatusIcon` 图标与 token 色 |
| **Keystrokes** | 按键显示（W/A/S/D/SPACE + 鼠标键）；按下态 accent 底 + `accentText`；Background/Border/TextColor/AccentColor |
| **Taco** | 底部滚动文字；`transform` 160ms ease-out；保留 `left` 定位语义；Background/Border/TextColor/AccentColor |
| **KeyBinds** | 模块按键绑定表；移除白色位图图标，改为标题条 + 键帽；Background/Border/TextColor/AccentColor |
| **ClosedCaptions** | 声音字幕；`ShowHeader`；忽略事件自带的杂色、统一走 `TextColor`/`Background` 与 `TextComponent` 强调；Background/Border/TextColor/AccentColor |
| **TabGui** | 分类/模块树；键盘交互与 `moduleToggle` 逻辑保持；分类按大写 ChicagoFLF 测宽；Background/Border/TextColor/AccentColor |

> HUD Editor 中额外列出 LiquidBounce 的**原生**组件（如原生 Minimap、TabGui、原生 Watermark 等，取决于客户端版本）。它们由 Java 侧绘制，不受 Web 主题变量控制；本主题的同名 Web 组件是独立实现，二者可同时在编辑器中出现。README 的“21 个组件”指主题注册的 Web 组件。

### 4.3 覆盖优先级与保留规则

```text
组件设置覆盖（非透明 COLOR / Radius≠Theme / DoubleBorder=true）
        ↓ 优先于
主题设置（light/dark 背景、边框、accent、圆角、字体缩放、HUD 透明度）
        ↓ 优先于
组件内置的语义 token 回退（--sb-hud-bg / --sb-border / --sb-text / --sb-radius …）
```

- 覆盖值以 `#AARRGGBB`（alpha 在前）与后端 ARGB 无符号整数互通；`#RRGGBB` 视为不透明白色 alpha。alpha 为 0 或数值为 0 → 不输出 `--sb-comp-*`，回退主题。
- `componentStyle(settings, opts)` / `componentStyleAttr(...)` 位于 `src/theme/component_style.ts`；组件只用 CSS 变量，不读取 `getComputedStyle` 做主题判断。
- 覆盖项属于组件设置本身，由 LiquidBounce 持久化；切换 light/dark 只重写 `<html>` 变量，**不会清除覆盖**。QA 中已验证：Keystrokes 背景 `#ffd24a` 在 dark 下保留，边框覆盖在切回 light 后仍保留；因边框未覆盖时自动跟随 dark 的 `#8f8a7e`。
- 重置覆盖：在 HUD Editor 该组件设置里把颜色填回 `#00000000`（或点色板透明），`Radius` 选 `Theme`，`DoubleBorder` 关闭。

---

## 5. 字体与许可

- **`nativeFont`: `"Monaco Regular"`** — LiquidBounce 的 `FontManager` 只加载 `metadata.fonts` 中列出的 TTF，并以 AWT 字体名作为 face 标识；`Monaco.ttf` 的内部名称为 `Monaco`（AWT 名 `Monaco Regular`），与 `nativeFont` 一致。`themeFontFace` 也因此不会找不到字体。
- **Monaco 的 upem 归一化**：原版 system.css 的 Monaco 在 13px 下实际字面仅约 6px（`unitsPerEm=1024`，大写高约 448），在本主题的紧凑 HUD/菜单里不可读。因此对 `public/fonts/Monaco.ttf` 只修改了 `head.unitsPerEm`（1024 → 683），**未改动字形轮廓与字符宽度比例**；等效于把 Monaco 的视觉字号放大 1.5×。AWT 原生文本（`nativeFont`）也会同步得到更可读的 12–16px 效果。原始字体保留在 `_dl/systemcss/monaco.ttf`（不在交付包内），字体替换说明记录于此。
- 随包字体：`ChicagoFLF.ttf`（标题/显示）、`Monaco.ttf`（正文/数值/`nativeFont`）、`ChiKareGo2.ttf`、`FindersKeepers.ttf`（可选展示字体）。`@font-face` 定义在 `src/app.scss`；`metadata.fonts` 同步列出，LiquidBounce 原生侧与 Web 侧都可用。
- **许可**：system.css 的字体与 Style 参考来自 [sakofchit/system.css](https://github.com/sakofchit/system.css)（MIT，Copyright © 2022 Sakun Acharige）。许可全文见 [`public/fonts/SYSTEMCSS-LICENSE.txt`](public/fonts/SYSTEMCSS-LICENSE.txt)。本主题不复制 system.css 的 CSS 代码，仅沿用其字体资源与设计语言，并在本仓库中重新实现组件样式。
- 默认主题的 Inter 字体已从 `public/fonts/` 与 `metadata.fonts` 移除；`dist/fonts/` 只包含上述 4 个 TTF 与许可文件。

---

## 6. 后端契约与实现说明

本主题**不修改 LiquidBounce 客户端源码**；它通过默认主题仓库已有的 REST/WS 通道工作：

1. **读主题快照**：`GET /api/v1/client/theme/systembounce` → `{name,id,colors,settings}`；`settings` 是 `HUD → Themes → Systembounce` 的只读序列化（扁平 camelCase：`themeMode`、`lightBackground`、…、`accent`、`fontScale`、`componentRadius`、`hudOpacity`，颜色为 ARGB 整数）。`theme_store` 用它初始化本地设置。
2. **写主题设置**：没有单独的主题设置写接口；主题值属于 `HUD` 模块的 `Themes` 分组，因此 `theme_store` 读取 `GET /api/v1/client/modules/settings?name=HUD`，修改 `themes → systembounce → <key>` 叶值后 `PUT` 同一 URL。`metadata.values` 的 `type`/`name`/`value`/`choices`/`range` 与 HUD 模块设置树一一对应，因此原生设置面板与 Theme 面板共用同一份持久化数据。
3. **外部修改同步**：监听 WS `valueChanged`；若变更的 `Setting.name` 属于主题的 9 个 name，则 debounce 重新读取 `GET /theme/systembounce` 并写回本地 store（不会与 Theme 面板的写回形成循环）。
4. **HUD 组件**：`GET /api/v1/client/components/systembounce` 返回组件列表；新增/移除/对齐/置顶/设置更新走默认主题已有的 `addComponent`、`setComponentAlignment`、`bringComponentToFront`、`setComponentSettings` 等接口；`componentsUpdate` WS 事件保持列表同步。编辑器中同时合并原生组件（`getNativeComponents`），本主题只在 `c.name` 命中自己的 Web 组件时渲染。
5. **主题覆盖项的读取/写入**：组件设置值与组件 JSON 的 `values[]` 对应，写回由默认主题的 `setComponentSettings` 完成；颜色覆盖以 ARGB 整数存储，前端再转为 hex 写内联变量。`DoubleBorder`、`Radius`、`ShowTags` 等以后端 `CHOICE`/`BOOLEAN` 的原始形态同步。

> **验证边界（如实说明）**：当前环境没有运行中的 Minecraft + LiquidBounce，因此以上写回路径是依据对 LiquidBounce 源码（`ThemeManager` / `ReadOnlyThemeSerializer` / `ModuleHud` / `ConfigSystem` / `WebHudComponent` 等）的阅读实现的，并已在 `tools/preview-server.mjs` 中按同样的 REST/WS 形状做了端到端验证（Theme 面板修改 → mock 状态 → 重新加载保持；HUD Editor 增删/拖拽/覆盖/重置 → 组件设置与 DOM 一致）。**真实客户端内的主题加载、原生 HUD→Themes 面板联动与组件持久化仍需实机冒烟测试**；若你的 LiquidBounce 版本更改了 `HUD → Themes` 分组路径或 REST 形状，只需调整 `src/theme/theme_store.ts` 中的路径解析（其余 CSS/组件/设置界面不受影响）。

---

## 7. 已知限制与说明

- **Minimap 实体数据**：默认主题 Web API 只暴露当前玩家、目标（`TargetChangeEvent` / `target`）与光标命中（`getCrosshairData`），**没有附近实体列表**。因此自绘 Minimap 中的 `EntityDot` 目前用于**当前目标标记**（显示在雷达边缘/方位上）与玩家自身箭头；`ShowEntities` 控制该目标的显示。指南针、时钟、坐标、朝向、缩放与旋转均为完整实现。原生 Minimap 仍在 HUD Editor 的 Additional Components 中可用。若后续版本提供实体列表事件，可在 `Minimap.svelte` 的 `entityMarkers` 派生处直接扩展。
- **原生 HUD 组件**：客户端 Java 侧绘制的原生组件（原生 Watermark/TabGui 等）不使用 Web 的 `--sb-*` 变量；本主题的同名 Web 组件在 HUD Editor 中独立存在，需在编辑器中启用主题组件。真实客户端的初始启用状态由各 `public/components/*.json` 的 `enabled` 决定；`tools/preview-server.mjs` 为截图另设了 15 个组件的展示集（`CraftingInventory`、`EnderChestInventory`、`TabGui`、`Taco`、`InventoryStatistics`、`Keystrokes` 可在 Add Component 中添加）。
- **`auto` 模式**：跟随 `prefers-color-scheme`；在没有该媒体查询的 WebView/OS 主题变化事件时，首次加载决定并在下次 `themeMode` 变化/刷新时重新评估。
- **窗口透明与原生屏幕**：CEF 是透明窗口，透明性必须由根层级保证——`index.html` 的内联样式把 `html, body` 与 `#app` 都显式设为 `background: transparent`（`html` 上色曾导致 HUD 下看不见世界、ESC/聊天只剩纯灰底，见 §9 第二轮修复），`src/app.scss` 的 `body` 同样不设背景。不透明纸面背景只加在具体路由容器上：`.menu`（`/title`、`/multiplayer`、`/altmanager`、`/singleplayer`、`/proxymanager`）与 `/clickgui`（不透明纸面 + dither 遮罩，**刻意**做成“纸面桌面”并盖住世界；原版默认是 `black 60%` 半透明压暗）。`/disconnected`、`/connecting`、`/basicmenu`、`/inventory`、`/hud`、`/none` 保持透明，原生 Minecraft 屏幕（断连提示、“连接中”、标题/背包界面）从 CEF 下方透出；`/browser` 自带底。因此断连页会同时显示原生“无法连接到服务器”文案/重试/返回按钮与主题叠加的右上账号、左下重连条（`27/28` 截图用注入的模拟原生层验证）。
- **菜单字号与缩放**：保留默认主题的 `zoom` 断点（`≤1366×1100 → 0.8`；`≤1200×700 → 0.5`；`≤540 → 0.4`），但把菜单/标题/设置的基数恢复到 System 6 量级（搜索 19、列表名 20、副标题 15、标签 14、按钮 18–20、账号名 20、主按钮 29、Modal 标题 18 等）。在 1920×1051 实机（zoom 0.8）下有效字号约 15–23px；`--sb-font-scale` 仍乘在其上。HUD 组件字号保持 12–14px 的紧凑量级（8px→10px 等）。
- **mock 预览**：`tools/preview-server.mjs` 仅用于验收与截图；它不实现完整客户端逻辑（标题页的 `OPTIONS` 在真实客户端走原生 Options 屏幕，mock 只记录 `previewState.screen`；菜单/账户数据为固定样例）。预览中的 HUD 对齐为展示布局，真实客户端以 `public/components/*.json` 的默认 `alignment` 为准；在 1600×900 预览中个别编辑标签条会因默认对齐较密而相互覆盖，拖拽即可分开（拖拽与吸附行为已通过测试验证）。
- **原生设置面板的折叠分组**：LiquidBounce 对 `CONFIGURABLE`/`TOGGLEABLE` 组默认折叠；本主题的新设置全部放在组件 `values` 顶层，因此在 HUD Editor 浮层中直接可见（`Radius`、`DoubleBorder` 在浮层底部，可滚动）；`Alignment` 仍由编辑器自身处理，不重复显示。
- **`fontScale`** 会缩放 HUD/ClickGUI/菜单中的字号，但不会改变 Electron/浏览器的最小字号或原生 Java HUD 的字体大小；`nativeFont` 由客户端统一加载，字号缩放仅作用于 Web 界面（以及组件 `Size` 设置）。
- **构建环境**：`vite.config.ts` 设置 `build.target: "esnext"`、`minify: false`。原因：Windows 上部分杀毒/索引器会锁定 esbuild 在 `TEMP` 中写出的压缩临时文件，导致 `vite build` 报 `Access is denied`（`esbuild` 在 `renderChunk` 阶段通过 `esbuild` 原生服务压缩时产生）；不压缩可稳定构建。产物 JS 约 1.49MB（gzip 337KB），CSS 约 252KB（gzip 35KB），对本地主题加载无影响。若你的环境可正常压缩，可把 `vite.config.ts` 的 `minify` 改回默认/`"esbuild"`。
- **QA 截图**：`docs/screenshots/` 由 `tools/qa/*.mjs` 在 mock 预览（1600×900、Chromium、deviceScaleFactor 1）下生成；字体已按上述 Monaco 归一化渲染。当前 29 张：亮/暗 ClickGUI、HUD、标题页、Theme 面板（含自定义与重置）、ClickGUI 自定义、HUD Editor、自定义覆盖/暗色保留/重置/拖拽、ArmorItems 槽位背景、各菜单亮暗（多人/AltManager/单人/代理）、账户快捷切换、断连页叠层（浅/暗）。`19-armor-slot-background.png` 由 ArmorItems 专项校验脚本生成；`03/04` 的 HUD 截图在根层注入了模拟游戏世界（天空/草地/太阳/云），用于验证 HUD 透明叠在世界上；`27/28` 的断连页截图注入了模拟原生 MC 屏幕，验证透明叠层效果。

---

## 8. 文件结构

```text
SystemBounce/
├─ public/
│  ├─ metadata.json              # 主题身份、字体、21 个组件、9 个主题设置值（由 sync-metadata 生成）
│  ├─ components/*.json          # 21 个组件的声明式 schema（对齐、默认值、覆盖项）
│  ├─ fonts/                     # ChicagoFLF / Monaco / ChiKareGo2 / FindersKeepers + LICENSE
│  └─ img/ …                     # 图标、菜单/背景资源（沿用默认主题）
├─ scripts/
│  ├─ sync-metadata.mjs          # theme-values.json + 字体目录 → public/metadata.json（predev/prebuild/precheck）
│  └─ audit.mjs                  # 交付审计（schema、token、硬编码色、依赖、dist）→ npm run audit
├─ src/
│  ├─ theme/
│  │  ├─ theme_config.ts         # 亮/暗 19 token、9 项默认值、schema、派生、applyTheme、变量写入
│  │  ├─ theme-values.json       # 9 项设置的单一数据源
│  │  ├─ theme_store.ts          # 读/写 HUD→Themes、WS 同步、预览与重置、auto 模式
│  │  └─ component_style.ts      # 组件级 --sb-comp-* 覆盖桥（0=跟随主题）
│  ├─ colors.scss                # 默认主题 271 个旧变量 → --sb-* 的桥接（保留所有既有变量名）
│  ├─ app.scss                   # 字体 @font-face、基础样式、--sb-* 回退
│  ├─ routes/
│  │  ├─ clickgui/tabs/theme/    # Theme 控制面板（SYSTEM 6 窗口）
│  │  ├─ clickgui/…              # ClickGUI、HUD Editor、设置浮层、菜单栏、面板、模块
│  │  ├─ hud/
│  │  │  ├─ Hud.svelte           # 组件分派 + 原生/主题组件合并
│  │  │  ├─ components.d.ts      # 组件设置类型
│  │  │  └─ elements/            # 21 个组件 + DraggableComponent + 子组件
│  │  ├─ menu/…                  # 标题/多人/账户/单人/代理/设置/弹窗/浏览器等
│  │  └─ browser/…               # 浏览器覆盖层
│  └─ integration/               # REST/WS/types/events/util（沿用默认主题）
├─ tools/
│  ├─ preview-server.mjs         # 本地 mock 客户端（静态 dist + mock REST/WS + 预览控制）
│  ├─ preview-assets/            # mock 用图标/头像/Logo
│  └─ qa/                        # Playwright QA：interact / hud-interact / shot / menu-shots
├─ docs/
│  ├─ ARCHITECTURE.md            # token 派生、设置存储、覆盖机制与后端契约
│  ├─ MARKETPLACE.md             # 资源站 Description（可直接粘贴的英文描述）
│  ├─ PUBLISHING.md              # 发布清单：表单、截图顺序、Release/API 流程
│  └─ screenshots/               # 验收截图（亮/暗、Theme、HUD Editor、菜单）
├─ .github/workflows/build.yml   # CI：push 构建；Release 打包 + 挂 Release + 上传 Marketplace
├─ LICENSE                       # GPL-3.0
├─ index.html                    # 首屏主题防闪 + 字体预加载 + 根层级透明（html/body/#app）
├─ vite.config.ts                # target esnext / minify false（见 §7）
├─ package.json                  # dev/build/check/audit/preview:server/qa:*
└─ README.md
```

关键入口：

- `src/theme/theme_config.ts`：`LIGHT_TOKENS`、`DARK_TOKENS`、`THEME_TOKENS`、`themeSchema`、`DEFAULT_THEME_SETTINGS`、`resolveThemeMode`、`deriveTokens`、`applyTheme`、`normalizeThemeSettings`、`spaceSeperatedNames`、`convertToSpacedString`。
- `src/theme/theme_values.json`：9 项 key/name/type/value/choices/range/optionLabels；`scripts/sync-metadata.mjs` 将其转成 metadata.values（COLOR → ARGB 整数）并写回 `public/metadata.json`。
- `src/routes/clickgui/tabs/theme/ThemeTab.svelte`：Theme 面板窗口；`Tabs.svelte`/`TabbedClickGui.svelte` 新增 `THEME` 标签（位于 `CLICKGUI` 与 `HUD EDITOR` 之后，选择状态按 `clickgui.tab` 记忆）。
- `src/routes/hud/Hud.svelte`：`c.name` → 组件；所有组件均传 `settings={c.settings}`（`TargetHud`/`ArmorItems` 另传 `componentId`，`ArmorItems` 传 `rowLength`）。

---

## 9. 验证记录

**2026-12-23 实机反馈修复（第一轮）**：用户在 HMCL 的 LiquidBounce 实机加载后反馈两点——① 断连页（`DisconnectedScreen`）看不到“无法连接到服务器”文字与按钮，但界面仍可交互；② 界面文字太小。根因与修复：① 背景层遮住了下方原生 MC 屏幕 → 移除 `body` 背景、纸面底色只加在 `.menu` 包裹的菜单路由，`/disconnected`、`/connecting` 等保持透明；② 上一轮为贴合 System 6 密度把菜单压到 13–15px 基数（再乘原版 0.8 zoom 后仅约 10–12px）→ 保留原版 zoom 断点，把菜单/标题/设置的基数恢复到 20–29px（有效约 15–23px），HUD 仍保持紧凑。已重新构建、截图（`27/28/29` 新增）并把 `dist` 重装到实机。

**2026-12-23 实机反馈修复（第二轮）**：用户再次反馈——③ 游戏内完全看不到游戏画面；④ 按 ESC 或打开聊天栏后整屏变成纯灰。用截图采样背景精确为 `#1c1c1e`（暗色纸面色）后定位：首轮只处理了 `body` 与 `.menu`，但 `index.html` 首屏内联样式仍给 **`html`** 设置了 `background: var(--sb-bg-primary)`；`html` 铺满整个 CEF 窗口，盖住下方游戏世界与原生暂停/聊天屏幕，因此 HUD 阶段看不到世界、ESC/聊天隐藏 Web HUD 后只剩纯色。修复：`index.html` 的 `html, body` 与 `#app` 一律 `background: transparent`，纸面只由路由容器（`.menu`、ClickGUI 遮罩）负责；`scripts/audit.mjs` 新增 3 项根背景回归断言（共 61 项）。`qa:shots` 新增 `injectWorld()` 假世界层并断言 `html/body/#app` 计算背景为透明；`03/04` 截图已刷新为“HUD 叠在世界上”。已重新构建并重装实机（`index.html` sha256 `6769d273ec480903…`）。实机复核：在游戏聊天栏执行 `.client theme reload`（或重启客户端），确认 ① HUD 下方能看到游戏世界；② ESC 与聊天栏显示正常（世界/暂停菜单/聊天）；③ 断连页、菜单仍正常。**ClickGUI 本身仍是全屏纸面桌面（设计如此），未透出世界**；若希望 ClickGUI 半透明透出世界，可把 `TabbedClickGui.svelte` 的遮罩改成 `color-mix(in srgb, var(--sb-bg-inset) 82%, transparent)`（原版为 `black 60%`）。旧版备份在 `_qa/backup-real/systembounce-before-scale`。

| 检查 | 结果 |
|---|---|
| `npm run build` | ✅ 成功；`dist/index.html`、`dist/metadata.json`、21 个组件 JSON、4 个字体、JS/CSS bundle 齐全 |
| `npm run check`（svelte-check） | ✅ **0 errors, 0 warnings** |
| `npm run audit` | ✅ **61 passed, 0 failed**（身份/字体/21 组件/9 设置/schema/token 对等/硬编码色/根层级透明回归/框架依赖/dist 校验） |
| 硬编码色审计 | `.scss` 0 处；`.svelte` 63 处命中全部在 5 个允许文件：`ThemeTab` ×2（说明文案里的默认 accent 示例）、`DraggableComponent` ×1（`&#215;` 坐标分隔符，正则误命中，非颜色）、`HotBar` / `Scoreboard` / `TextComponent` ×20（Minecraft 调色板数据表）；其余组件/菜单样式均为 `var(--sb-*)`（`npm run audit` 强制） |
| `npm run qa:theme`（mock 预览） | ✅ 亮→暗→自定义 accent/字号/圆角/透明度→持久化→Esc 返回→重置；无 console error/4xx |
| `npm run qa:hud`（mock 预览） | ✅ 添加 Keystrokes（15→16）、展开设置、背景 `#ffd24a` → `-11702`、暗色切换保留覆盖、边框覆盖、重置回主题、移除、拖拽 Block Counter；无 console error/4xx |
| `qa:shots` / `qa:menus` | ✅ 亮/暗 HUD、ClickGUI、Theme 与 29 张菜单截图（标题、多人、AltManager、账户切换、单人、代理、断连叠层；见 `docs/screenshots/`）无 console error / 失败请求；`qa:shots` 验证 `html/body/#app` 计算背景透明且 HUD 叠在注入的假世界上；`qa:menus` 的断连页注入了模拟原生 MC 层验证透明叠层 |
| ArmorItems `SlotBackground` | ✅ 单独验证：`#ffd24a` → `--sb-comp-slot-bg`、槽位 `rgb(255,210,74)`、服务器 `slotBackground=-11702`、清空后回退主题 |
| 真实 LiquidBounce 实机 | ⏳ 主题已实机加载（HMCL）。第一轮反馈（断连页文字/按钮被遮、字太小）已修；第二轮反馈（HUD 下无游戏画面、ESC/聊天纯灰）已定位到 `index.html` 的 `html` 背景并修复，最新 `dist` 已重装实机 themes 目录，**待用户 `.client theme reload` 后复核**：HUD 下方世界、ESC/聊天、断连/多人页。⚠️ 原生 HUD→Themes 联动、跨重启持久化仍建议实机冒烟一次（mock 端到端已覆盖同一 REST 契约） |

复现 QA 见 §1.3；审计细节直接运行 `npm run audit`（彩色 ✓/✗ 与允许文件说明）。

---

## 10. 发布到 LiquidBounce Marketplace

发布清单、可直接粘贴的 **Description**、截图顺序与 GitHub Release/API 配置见 [`docs/PUBLISHING.md`](docs/PUBLISHING.md) 与 [`docs/MARKETPLACE.md`](docs/MARKETPLACE.md)。简短流程：

1. 公开源码仓库：[github.com/steamsmartmaster/SystemBounce](https://github.com/steamsmartmaster/SystemBounce)（`main` 已推送，最新 `4797a3d`；后续更新用 `push-systembounce.bat` 或 `git push`）。
2. 在 <https://liquidbounce.net/account/resources> → **New resource**：Type `Theme`、Name `SystemBounce`、Description 复制 `docs/MARKETPLACE.md`、Source URL 填仓库地址；建议关闭 community edits、勾选 staff 可编辑 README/截图。
3. 创建后上传 7 张推荐截图（`docs/PUBLISHING.md` §2）；在资源页记下 **Item ID** 并生成 **API Token**。
4. GitHub 仓库 Settings → Secrets and variables → Actions：Variable `MARKETPLACE_ITEM_ID`、Secret `API_TOKEN`。
5. 发布 GitHub Release（tag `v1.0.0`，非 pre-release）。`.github/workflows/build.yml` 会自动构建、审计、把 `systembounce-v1.0.0.zip` 挂到 Release，并推送到 Marketplace（`POST /marketplace/items/<id>/revisions`）；通常需等待审核后上架。

本地 git 已初始化并提交；`_qa/`、`dist/`、`node_modules/` 已忽略。`LICENSE` 为 GPL-3.0。

---

## 11. 致谢与来源

- 设计语言与字体参考：[sakofchit/system.css](https://github.com/sakofchit/system.css)（MIT；字体与许可见 `public/fonts/SYSTEMCSS-LICENSE.txt`）。
- 默认主题骨架、组件注册约定与构建配置：[CCBlueX/LiquidBounce-Theme](https://github.com/CCBlueX/LiquidBounce-Theme)（CCBlueX，GPL-3.0）。
- 组件清单与后端行为以 LiquidBounce 客户端源码为准；本仓库只包含主题前端代码、资源与预览/QA 工具，不包含或修改任何客户端 Java 代码。
- 本主题以 **GPL-3.0** 发布，见 [`LICENSE`](LICENSE)。
