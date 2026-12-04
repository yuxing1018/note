# 交接说明（给"换一台电脑继续改"的自己和未来的我）

最后更新：2026-12-04（对应当前 `main`）

---

## 一、这套东西是什么

一套「便笺 / TODO」应用，同一份前端源码有三种跑法：

| 形态 | 目录 | 说明 |
|---|---|---|
| 网页版 | `bq-desk/` | 纯静态（app.js + styles.css + index.html + data.js），数据在 localStorage |
| 桌面版 | `app/` | Electron 壳：主窗口 + 贴边便笺条（`app/sticky/`）+ 全局快捷键 `Alt+Shift+B` |
| 单文件版 | `node build-all.mjs` 生成 `bq-desk/bq-desk-local.html` | JS/CSS 内联，双击即用，便于分发 |

**桌面版加载的不是 `bq-desk/`，而是构建产物 `app/renderer/`。**
改完网页源码必须重跑 `node build-all.mjs`，否则桌面版还是旧的。

---

## 二、目录与关键文件

```
bq-desk/app.js         ← 网页版全部逻辑（约 4400 行，单文件 IIFE）
bq-desk/styles.css     ← 网页版全部样式（约 90KB，补丁较多，见"已知坑"）
bq-desk/index.html     ← 外壳，只引 data.js / app.js / styles.css
bq-desk/data.js        ← 空白种子（notes: []）
app/main.js            ← Electron 主进程：窗口、单实例锁、协议 desk://app、快捷键
app/preload.js         ← contextBridge 暴露 window.deskApp
app/sticky/desk.js     ← 桌面便笺条 + 便笺窗口逻辑（索引条、列表、计划窗口）
app/sticky/desk.css    ← 便笺条样式
app/package.json       ← electron + electron-builder 配置（mac dmg / win nsis）
build-all.mjs          ← 构建：单文件版 + dist 副本 + app/renderer
build-dist.mjs         ← 打包多版本（历史脚本）
.github/workflows/build-macos.yml  ← 打 tag 自动出 dmg
```

---

## 三、数据模型（localStorage key: `bq-desk-state-v1`）

```js
state = {
  notes: [{
    id, text, html,
    kind: 'todo' | 'free',        // free = 自由便笺
    date: 'YYYY-MM-DD',           // 起始日（归属日）
    end: 'YYYY-MM-DD' | '',       // 截止日；空 = 只属于当天
    cardSpan: true | false,       // true = 整张便笺统一延续（不每天重复）
                                  // false + end = 单条任务自己设了截止日（每天出现）
    done, doneAt, order, pinned, desktop, prio, tone, tag, event, url, parent
  }],
  plans: [{ id, text, start, end, done, pinned, desktop, tone, items: [{id,text,done}] }],
  theme: {
    paper, cover, board,          // 纸色 / 封面（有日期那张纸）/ 底板（外壳）
    title, mode, layout, ruled, hideCards,
    dayTitles: { 'YYYY-MM-DD': '自定义标题' },   // 每一页的名字
    pinnedDays: ['YYYY-MM-DD'],                 // 钉到桌面的整页
    tocOpen, pageDate, planActive, tocSort,     // 便笺本：目录开关 / 当前页 / 选中计划 / 排序
    freeActive, freeSort, pinToday, pageTarget
  },
  free: { text }, freeId,
  summaries: { 'YYYY-MM-DD': '今日小结' },
  meta: { updatedAt }
}
```

**关键规则（很容易改错）**

- 便笺在某一天出现 = `date === 那天`，或（`end` 存在 且 `!cardSpan` 且 `date < 那天 <= end`）。
- 「所有便笺」按 `date` 分组；自由便笺单独成卡（标题带「· 自由」）。
- 日历 / 周页 / 桌面便笺按"区间覆盖"显示（任何落在 date..end 的天都算）。

**`normalize()` 是白名单**：新增 `theme.xxx` 字段时必须同时加进去，否则每次刷新都会被重置（历史上吃过这个亏）。

---

## 四、日常命令

```bash
# 1) 构建（改完网页/便笺条源码必跑）
node build-all.mjs

# 2) 本机桌面版：把产物同步进已安装的 Electron 应用
copy app\renderer\* %LOCALAPPDATA%\Programs\BianQian\resources\app\renderer\ /Y
# 然后重启 便笺.exe（先杀掉再启动，避免旧进程占用）

# 3) 发布网页版到内网站点
node "<html-hosting 技能目录>/scripts/publish.mjs" bq-desk --site-id a8553df50b3d04d1a99837e60dbb3397

# 4) 打 dmg（Windows 上做不了，必须 macOS 或 GitHub Actions）
git tag v1.1.1 && git push origin v1.1.1
```

桌面版数据目录：`%APPDATA%\BianQianDesk`（覆盖安装不会丢数据）。

---

## 五、已知坑（血泪）

1. **styles.css 是补丁堆**。很多 `.daycard / .day-grid / .dc-*` 规则被反复覆盖，末尾几段"定稿"用 `!important` 压住前面的。改样式时优先**追加**在文件末尾，并确认选择器优先级够；不要轻易改前面的老规则。
2. **`node` 在本机其实是 Bun**：`node --check file.js` 可能会**执行**文件；要校验语法用 `node --check` 时先确认行为，或用 `node -e` 读文件再 `new Function()`。
3. **CRLF 坑**：文件混用 CRLF/LF 时，编辑器的精确替换会失败。用 Node 脚本 `readFileSync().replace(/\r\n/g,'\n')` 再写回。
4. **Electron 缓存**：改了 CSS 没生效，先杀进程重启；仍不对就删 `%APPDATA%\BianQianDesk\Cache`。
5. **单实例锁**：`main.js` 用了 `requestSingleInstanceLock()`，多开会聚焦已有窗口；调试时注意别同时开两个版本。
6. **发布需要 site-id**：内网站点 `a8553df50b3d04d1a99837e60dbb3397`，不带 `--site-id` 会新建一个站点。
7. **dmg 未签名**：Mac 上首次打开要右键→打开，或 `xattr -dr com.apple.quarantine /Applications/便笺.app`。
8. **自由便笺旧迁移**：只在"一条自由便笺都没有"时执行一次，否则会每天复制一张（已修）。

---

## 六、当前状态与可能继续做的事

已完成：多页便笺本（目录/标题/排序）、跨天两种口径、所有便笺搜索、计划卡片化、计划置顶、
日历年月选择、封面/底板分离、桌面索引条常显、桌面行拖动排序。

可能的下一步：

- `styles.css` 清理：把历史补丁合并成一份正式样式（现在约 90KB，重复规则很多）；
- 「所有便笺」自由便笺重复项的一次性清理（同一天同文本只留最早一条）；
- 跨天任务在桌面便笺窗口里的口径（目前按区间覆盖，和 TODO 页规则不完全一致）；
- 若要多端同步，需要后端（飞书多维表格是最省事的候选）。

---

## 七、隐私约定

- 仓库只放源码，**不放** `personal-data.js`、`import-web.json`、备份 JSON、截图、本机绝对路径；
- 提交前跑一遍敏感词检查：`沈玉星 / 携程 / 秋招 / yuxingshen / ctrip / 内部域名`。
