# 发布到 LiquidBounce Marketplace

这份清单把 **SystemBounce** 发到 <https://liquidbounce.net/marketplace> 的 "New resource" 表单所需的文字、截图与仓库配置一次准备好。照着从上到下做即可。

> 资源站的发布流程（2026-12 现行）：**先创建资源 → 拿 Item ID 与 API Token → 配到 GitHub 仓库 → 发布一个 GitHub Release**。Release 触发 `.github/workflows/build.yml`，自动构建、把 `systembounce-<tag>.zip` 挂到 Release，并推送到 Marketplace（通常等待审核后上架）。参考：[LiquidBounce Addon Template · Publishing](https://github.com/CCBlueX/LiquidBounce-Addon-Template#publishing)、[Tinted workflow](https://github.com/CCBlueX/LiquidBounce-Theme-Tinted/blob/main/.github/workflows/build.yml)。

---

## 0. 仓库与推送（已推送完成）

源码仓库：**<https://github.com/steamsmartmaster/SystemBounce>**（公开；`main` 已推送，最新提交 `4797a3d`，远端 617 个文件）。

- 已配置 `origin`；远端最初的 README 初始提交 `f53aa02` 已合并进本地历史（README 已包含原 About 句子），后续直接快进推送即可。
- 以后更新代码后推送：双击 `push-systembounce.bat`（使用 `C:\Program Files\Git\cmd\git.exe` + Windows 凭据管理器；本机已验证可用），或执行：

```bash
cd D:/sss-data/workplace/SystemBounce
"C:\Program Files\Git\cmd\git.exe" push -u origin main
```

> GitHub 不接受账号密码。若凭据失效，改用 `push-systembounce-token.bat`（提示粘贴 Classic PAT，`repo` scope；仅本次使用、不保存）或 GitHub Desktop。**不要把 token/密码发到聊天里。**

表单里的 Source URL 直接填 `https://github.com/steamsmartmaster/SystemBounce`；`dist/` 不在仓库里（`.gitignore`），由 Release 时的 GitHub Actions 构建。

---

## 1. 填写 "New resource" 表单

入口：登录后打开 <https://liquidbounce.net/account/resources> → **New resource**（或 Marketplace 右上角）。

### 1.1 Type

选 **Theme**（"A web theme for the client interface. Published from a GitHub release."）。

### 1.2 Name

```text
SystemBounce
```

### 1.3 Description

把 [`docs/MARKETPLACE.md`](MARKETPLACE.md) **整个文件**的内容复制粘贴进去（约 7.5k 字符，远低于 20000 上限）。

- 这是英文版；网站面向国际用户，`JelloBounce`、`BeautifyBounce`、`Wurst` 等主题描述都是英文。
- 文件里不含 Markdown 图片链接；截图在创建资源后上传到画廊（表单说明：*screenshots and dependencies come after creating it*）。
- 若你更想要中文版描述，告诉我，我按同样结构翻译一份（约 10 分钟）；一般建议英文。

### 1.4 Source URL

```text
https://github.com/steamsmartmaster/SystemBounce
```

已推送成功；`main` 最新提交 `4797a3d`，仓库首页可直接看到完整源码、README、LICENSE 与 `.github/workflows/build.yml`。

### 1.5 两个复选框

| 选项 | 建议 | 原因 |
|---|---|---|
| **Allow community edits** | ❌ 不勾 | 关闭后只有你（和 staff）能改介绍、截图、依赖；社区不能改你的内容。 |
| **Allow staff to edit README and screenshots** | ✅ 勾选 | 允许官方 staff 在你漏图/描述排版有问题时补展示图、修 README；不影响源码，也不允许删资源。 |

然后点击 **Create**（或页面上的创建按钮）。

---

## 2. 上传画廊截图

创建后进入资源页，按下面顺序上传（截图都在 [`docs/screenshots/`](screenshots/)，1600×900、已实机/预检验证）：

| 顺序 | 文件 | 建议 caption |
|---|---|---|
| 1（封面） | `01-clickgui-light.png` | Paper ClickGUI — System 6 desktop, hard borders, dithered wallpaper |
| 2 | `03-hud-light.png` | In-game HUD over the world — light paper tokens |
| 3 | `02-clickgui-dark.png` | Graphite ClickGUI — charcoal and cream |
| 4 | `08-theme-dark.png` | Theme control panel — mode, background/border, accent, font scale, radius, HUD opacity |
| 5 | `09-theme-custom-dark.png` | Custom accent, radius and opacity applied live |
| 6 | `12-hud-editor.png` | HUD Editor — draggable components and settings popovers |
| 7 | `29-account-switcher-light.png` | Account switcher on the paper desktop |

可加的备选（若站上允许更多）：

- `19-armor-slot-background.png` — ArmorItems slot background override (`#ffd24a`)
- `15-hud-override-dark.png` — per-component override kept after switching to dark
- `27-disconnected-overlay-light.png` — native disconnected screen showing through the transparent overlay

第一张就是列表页封面，建议用 `01-clickgui-light.png`（最能一眼看出 System 6 语言）。截图上传后如果站点要求压缩，保持 1600×900 即可。

依赖（Dependencies）留空。

---

## 3. 拿 Item ID 与 API Token

1. 发布后，在资源页右侧（或资源编辑页）找到 **Item ID**（数字，例如 `913`）。
2. 在 <https://liquidbounce.net/account/resources> 生成 **API Token**，权限勾选 `marketplace`（或页面上的 marketplace scope）；**Token 只显示一次**，立刻复制保存。
3. 打开 GitHub 仓库 → **Settings → Secrets and variables → Actions**：
   - **Variables** → New repository variable：`MARKETPLACE_ITEM_ID` = 上面的数字 ID
   - **Secrets** → New repository secret：`API_TOKEN` = 刚生成的 Token

> 这里用的是 GitHub 的 **Variable**（明文、非敏感）和 **Secret**（加密）两种，名字必须与上面完全一致。没有配 Variable 时，Release 仍会构建并挂 zip，但不会上传到 Marketplace（workflow 里的条件会跳过上传）；配好 Variable 但没配 Secret 时上传会报错。

---

## 4. 发布第一个版本（GitHub Release）

本地源码已经提交在 `main`，`public/metadata.json` 的版本是 `1.0.0`。

1. 在 GitHub 仓库首页 → **Releases** → **Draft a new release**。
2. **Choose a tag**：输入 `v1.0.0` → **Create new tag on publish**（目标分支 `main`）。
3. **Release title**：`SystemBounce v1.0.0`
4. **Describe this release**（会成为 Marketplace 的 changelog；用英文）：

```markdown
First public release of SystemBounce.

- System 6 / system.css-inspired Paper (light) and Graphite (dark) themes with a shared semantic token set and Auto mode.
- Full ClickGUI, HUD Editor and menu/overlay restyle: hard 1px borders, double-outlined modals, title bars with close boxes, racing stripes and a dithered paper desktop.
- New THEME tab in ClickGUI: light/dark background and border, accent, font scale (0.85x / 1.0x / 1.15x), component radius (0 / 2 / 4 px) and HUD opacity (0-100%), with per-item reset.
- 21 HUD components, including a custom retro Minimap, a per-row fit-content ArrayList, TargetHud, ArmorItems, Hotbar, Inventory variants and Text/Image/Watermark.
- Per-component Background / Border / Text / Accent / Radius / DoubleBorder overrides that survive theme switches.
- ChicagoFLF, Monaco (normalized, nativeFont "Monaco Regular"), ChiKareGo2 and FindersKeepers bundled.
- Transparent HUD/ESC/chat/menu overlays; transparent disconnected and connecting screens so the native Minecraft UI stays visible.
- Tested on LiquidBounce 0.43.0 / Minecraft 26.3.
```

5. 确认 **Set as a pre-release** 不勾（勾了不会上传 Marketplace）。
6. 点击 **Publish release**。

随后在仓库 **Actions** 里会运行 `Build & Publish`：

1. `npm ci` → `npm run check` → `npm run build` → `npm run audit`
2. 打包 `systembounce-v1.0.0.zip`（主题文件在 zip 根目录）
3. 把 zip 上传到该 GitHub Release
4. `POST https://api.liquidbounce.net/marketplace/items/<Item ID>/revisions`，`version=v1.0.0`，附 changelog 与 source 信息

检查 **Actions 日志**最后一步是否 `HTTP 200/201`；然后回到资源页 / Marketplace 看版本是否出现。**新资源/新版本可能需要审核**（trusted publisher 之外通常要等），若几分钟后没出现，先在资源页看是否有 Review/Pending 状态，或到 [LiquidBounce Discord](https://liquidbounce.net/discord) 的 theme/marketplace 频道问一下。

> 如果 Actions 里 `Publish to the LiquidBounce Marketplace` 被跳过：检查 `MARKETPLACE_ITEM_ID` 是否建成了 **Variable**（不是 Secret）、仓库是否 public、以及 release 是否不是 pre-release。
> 如果 `Attach archive to the GitHub release` 失败：检查仓库 Settings → Actions → General 的 Workflow permissions 是否允许 Read and write（workflow 已声明 `contents: write`；组织仓库可能要在组织层允许）。
> 如果 `npm ci` 失败：把 `npm ci` 改成 `npm install`（lockfile 在 Linux 上偶发平台可选依赖差异）。改动后提交、重跑 Release 即可。

---

## 5. 之后的版本

1. 改 `public/metadata.json` 的 `version`（如 `1.0.1`）与 `package.json` 的 `version`（保持一致）；`package.json` 的 version 不参与上传，但保持一致便于排查。
2. 提交并推送到 `main`。
3. 新建 Release：tag `v1.0.1`，标题、changelog 写本次改动，Publish。
4. 工作流自动构建、挂 Release、上传新 revision。tag 是 Marketplace 上显示的版本号（如 `v1.0.1`）。

> 普通 push 到 `main`（以及手动 `workflow_dispatch`）只会构建并保留 Actions artifact，**不会**发布；只有 Release 才会发布。

---

## 6. 如果暂时不想配 GitHub Actions

仍可以先完成 **第 1 步建资源 + 第 2 步传截图**：Source URL 指向仓库即可，资源页可以先以“无 revision/待发布”的状态存在。等你有空或拿到 Item ID/Token 后，再补第 3–4 步。此时代码仓库、Release zip 都已就绪，不需要改主题源码。

---

## 7. 本仓库已为你准备好的东西

| 文件 | 作用 |
|---|---|
| `.github/workflows/build.yml` | 已改写成当前 Marketplace 流程：push main 构建并留 artifact；Release 构建 + 审计 + 打包（主题文件在 zip 根）+ 挂 Release + `POST /marketplace/items/<id>/revisions`（`API_TOKEN` + `MARKETPLACE_ITEM_ID`）。 |
| `docs/MARKETPLACE.md` | 直接粘贴进 Description 的英文描述（约 5.8k 字符）。 |
| `docs/screenshots/` | 29 张 1600×900 截图；上面第 2 节是推荐上传顺序。 |
| `LICENSE` | GPL-3.0（与所基于的 LiquidBounce 默认主题及 Tinted/Neverlose 等主题一致）。 |
| `README.md` | 开发/构建/架构/验证记录/致谢；含发布入口。 |
| 本地 git | 已 `git init -b main` 并提交全部源码（`_qa`、`dist`、`node_modules` 已忽略）。 |

---

## 8. 常见问题

**Q：Marketplace 列表里主题版本显示 `build-...` 还是 `v1.0.0`？**
A：显示上传时 `version` 字段的值；本流程上传的是 Release tag，即 `v1.0.0`。部分主题显示 `build-<hash>` 是因为它们用分支构建号作为版本；两种都能用。

**Q：Source URL 可以填别的地址吗？**
A：表单要求源码仓库；填 GitHub 仓库最稳妥（也便于以后上传 revision 时带 source 信息）。只填主题主页/网盘可能被审核拒绝。

**Q：发布后多久能在客户端里 `.marketplace list theme` 看到？**
A：取决于审核；通过后客户端会拉到新 revision。用户也可以在主题页直接下载 `dist` 手动装（把内容放进 `themes/systembounce/`），但 Marketplace 上架后推荐 `.marketplace subscribe <id>` / 客户端安装。

**Q：需要把 `dist` 提交进 git 吗？**
A：不需要，已忽略；CI 每次从源码构建。Release 的 zip 由 CI 生成并挂到 Release。

**Q：`v1.0.0` 的版本号和 `dist/metadata.json` 的 `version` 不一致会怎样？**
A：Marketplace 的 revision version 取 Release tag；`metadata.json` 的 `version` 供客户端与主题自身显示/更新判断。两者保持一致（`1.0.0` ↔ `v1.0.0`）最清晰，建议每次同步改。
