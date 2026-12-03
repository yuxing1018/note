# note

一个本地优先的便笺 / TODO 应用，包含两个形态：

- **网页版**：`bq-desk/`，纯静态文件，无需后端，数据存在浏览器 localStorage。
- **桌面版**：`app/`，Electron 壳，额外提供桌面便笺窗口、贴边索引条、全局快捷键。

数据默认只存在本机，不会上传到任何服务器。

---

## 零、三种用法速查

| 想做什么 | 命令 | 结果 |
|---|---|---|
| 自己用网页版 | `npx serve bq-desk` | 浏览器打开即可，数据存 localStorage |
| 发给别人一个文件 | `node build-all.mjs` | `bq-desk/bq-desk-local.html`，单文件双击即用 |
| 自己用桌面版 | `node build-all.mjs` → `cd app && npm i && npm start` | Electron 主窗口 + 贴边便笺条 |
| 打个安装包分发 | `node build-dist.mjs` | `dist/` 下的安装包（需 electron-builder） |

前置条件：网页版不需要任何环境；桌面版需要 **Node.js 18+**。

> **最容易踩的坑**：桌面版加载的是构建产物 `app/renderer/`。改完 `bq-desk/`（网页源码）或 `app/sticky/`（便笺条）之后，**必须重新执行 `node build-all.mjs`**，否则桌面版看到的还是旧页面。

本项目已实测：在一个全新克隆的目录里执行 `node build-all.mjs`，会正常产出 `app/renderer/` 全套文件和 337 KB 的单文件版。

---

## 一、网页版怎么用

### 方式 A：直接打开（最快）

双击 `bq-desk/index.html` 即可。

> 部分浏览器在 `file://` 下会禁用 localStorage，此时应用会进入“临时模式”（改动会编码进网址，刷新不丢，但换标签页会丢）。想长期保存，用方式 B。

### 方式 B：本地起一个静态服务（推荐）

```bash
cd bq-desk
npx serve .
# 或：python -m http.server 8080
```

浏览器打开终端给出的地址（如 `http://localhost:3000`）。

### 方式 C：打包成单文件 HTML

```bash
node build-all.mjs
```

会在 `bq-desk/` 生成把 JS/CSS 全部内联的 `bq-desk-local.html`，单文件即可分发、双击打开。

---

## 二、桌面版怎么用

需要 Node.js 18+。桌面版运行前要先**生成 `app/renderer/`**（主进程加载的页面就是它）：

```bash
node build-all.mjs     # 生成 app/renderer（网页版 + 便笺窗口），顺便产出单文件版
cd app
npm install            # 安装 electron
npm start              # 启动
```

> 每次改了 `bq-desk/` 或 `app/sticky/` 的源码，都要再跑一次 `node build-all.mjs`，否则桌面版看到的还是旧页面。

启动后：

- 主窗口是便笺本本体；
- 右侧会贴一条**索引条**，点标签切换页面；
- `Alt + Shift + B` 显示 / 隐藏桌面便笺窗口；
- 数据存放在系统用户目录（Windows：`%APPDATA%\BianQianDesk`），升级程序不会覆盖。

### 打包成可分发程序（可选）

```bash
cd app
npm install
npm run dist:win    # Windows 安装包（NSIS）
npm run dist:mac    # macOS 的 .dmg —— 只能在 macOS 上跑
```

产物都在仓库根目录的 `dist/`。

### macOS 的 .dmg

**`.dmg` 必须在 macOS 上生成**（打包过程要调用系统的 `hdiutil`），Windows / Linux 都做不出来。三种办法：

**办法 1：用仓库自带的 GitHub Actions（不需要自己有 Mac，推荐）**

1. 打开仓库 → **Actions** → 左侧 **Build macOS DMG** → 右侧 **Run workflow**；
2. 等 3～5 分钟；
3. 运行详情页底部 **Artifacts → dmg**，下载 `便笺-1.0.0.dmg`。

也可以打 tag 自动触发：`git tag v1.0.0 && git push origin v1.0.0`。

**办法 2：借用一台 Mac**

```bash
node build-all.mjs
cd app && npm install
npx electron-builder --mac dmg --publish never
```

**办法 3：找有 Mac 的同事代打**，把仓库给他，跑上面两条命令。

> 说明：项目**没有 Apple 开发者签名证书**，打出来的 dmg 未签名。macOS 用户第一次打开需要「右键 → 打开」，或在「系统设置 → 隐私与安全性」里点「仍要打开」；也可用 `xattr -dr com.apple.quarantine /Applications/便笺.app` 去掉隔离标记。

图标：`app/build/icon.png` 是从 `icon.ico` 里取出的 256×256 图层，够用；若有 1024×1024 PNG，替换它会让 Dock 图标更清晰。

---

## 三、目录说明

```
bq-desk/            网页版（app.js / styles.css / index.html / data.js）
app/                Electron 主进程、preload、桌面便笺窗口
  sticky/           贴边便笺条与索引条的页面与样式
build-all.mjs       生成单文件版 / 同步到桌面 App 的 renderer
build-dist.mjs      打包桌面安装包
```

`bq-desk/data.js` 是**空白种子**（不含任何便笺内容）。想预置自己的内容，可在项目根目录放一个 `personal-data.js`（导出结构相同），`build-all.mjs` 会优先使用它。

---

## 四、数据与隐私

- 所有便笺、计划、设置都存在本机 localStorage；
- 备份：应用内「配置台 → 备份」可导出 JSON，换机器后导入即可；
- 仓库内不包含任何个人数据。

## 五、常见问题

**Q：双击 `index.html` 打开后，刷新一下内容就没了？**
说明浏览器在 `file://` 下禁用了 localStorage，应用进入了「临时模式」（改动写在网址里）。改用 `npx serve bq-desk` 或单文件版即可正常保存。

**Q：桌面版启动是白屏 / 报找不到 `renderer`？**
先执行一次 `node build-all.mjs`，它会生成 `app/renderer/`。

**Q：改了代码，桌面版却没变化？**
同上，重新构建；网页版则要 `Ctrl+Shift+R` 强刷。

**Q：数据存在哪？换电脑怎么办？**
桌面版：`%APPDATA%\BianQianDesk`；网页版：浏览器 localStorage。换机器用「配置台 → 备份 → 导出」，新机器导入即可。

**Q：想预置自己的便笺内容再分发？**
在项目根目录放 `personal-data.js`（导出结构与 `bq-desk/data.js` 相同），`build-all.mjs` 会优先用它；没有这个文件时用空白种子。

**Q：桌面版有两个实例互相抢数据？**
主进程已用 `requestSingleInstanceLock()` 限制为单实例，重复启动会聚焦已有窗口。
