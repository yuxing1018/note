# voca 2.0 · IELTS 口语意群助手

以三层语义树为主干的实时口语练习页面：

- **上位层 Expression**：固定表达 / 语义框架（`exercise keeps me in shape`、`it clears my head`），字号最大
- **中层 Node**：这段话涉及的具体项（`yoga`、`running`、`barbershop`），字号中
- **下层 Child**：这个具体项**自己的**下位词（`downward dog`、`vinyasa flow`、`shin splints`），字号最小

说一个意群，词云就刷一层；具体项会自动展开它自己的下位词，也能点左上角 `▾` 手动展开/收起。每个词点一下就是收藏，导出记录与录音。

## 跑起来

双击 `start.cmd`（Windows），或命令行：

```bash
node server.mjs          # → http://127.0.0.1:5199
```

必须走 http（麦克风与语音识别在 `file://` 下会被浏览器拦住）。Chrome / Edge 体验最好。

> **内网预览链接不能录音**：`xiaobang.ctrip-it.com/site/...` 的页面跑在 CSP 沙箱里（不透明源），浏览器会以 `SecurityError: Invalid security origin` 拒绝麦克风，localStorage 同样被禁。要真的录音，用本地 `start.cmd`，或者把整个目录部署到 Vercel / 任意不套沙箱的 https 静态托管。

## 三条输入通路

| 方式 | 说明 |
| --- | --- |
| 麦克风 | 点球体一次开始/停止，点两下重置词云；左下角录音键同步录 webm |
| 打字 | 底部「打字」按钮，回车当作一个意群提交（没有麦克风时用） |
| 示例 Demo | 球下方「示例 Demo」，自动播 8 句发型/旅行对话，自带中英双语字幕 |

## 接一个大模型（可选）

右上角「AI 设置」填 OpenAI 兼容接口（DeepSeek / 通义 / OpenAI…）：

- Base URL 例：`https://api.deepseek.com/v1`
- 模型例：`deepseek-chat`

不填也能用：内置语义库（15 个 IELTS 场景话题的**三层树**，约 600 条上位表达 / 具体项 / 下位词）按话题解析，词会轮转出现，不会每次都吐同一批。接上模型后走「实时语义流」解析：system prompt 要求输出同一棵树
`topic / expressions[] / nodes[{en,zh,children[]}] / upgrade / summary / suggestions / translation` 的严格 JSON，并带负面清单（禁用 Inclement、Moreover、Consequently 这类作文腔词），只给母语者口语里的词组。

密钥只存在内存里，刷新即清空，不会写进任何文件。

## 界面里有什么

- 顶部：`KEY WORDS / 关键词`、`REAL-TIME CHATTING / 实时聊天`；右上角导出、收藏、AI 设置
- 中间：低存在感的球形智能体，上方是意群云（Topic 标签 + 三层词颗粒；上一组变淡保留，具体项左上角 `▾` 展开它自己的下位词）
- 球下方：`点一下开始 · 双击重置关键词` + `CC` 双语字幕开关 + 目标语言 + 示例
- 右侧气泡框：`1 · AI 提示`（实时总结 / 换一种说法 / 可以接着说）、`2 · 历史`（逐句英中对照）、`3 · 词典`（云上的词 + 全库搜索 + 层级说明）
- 左下角：录音键与计时；底部中偏右：上传参考（PDF / Word / 图片 / 文本，可多选）
- 右上角导出：transcript.txt + 录音 .webm

## 已知边界

- 语音识别走浏览器自带的 Web Speech 服务，公司内网可能连不上；此时用「打字」或「示例」。
- 录音与识别是两条独立通路：识别服务挂了也能存下录音并导出；麦克风被拒时录音键下方会写明原因（沙箱禁止 / 权限被拒 / 没有设备），并自动打开打字条。
- 逐句中文翻译由模型提供；内置语义库模式下字幕只有英文，示例 Demo 自带中文。
- PDF 文本提取是尽力而为（解 FlateDecode 流抓 Tj/TJ）：扫描版或自定义字体的 PDF 会读不出文字，只作为参考文件挂在底部。
- 收藏与历史只存在内存中（内网预览页跑在沙箱 iframe 里，禁用了 localStorage），需要留存就用导出的 txt。
- 静态站，可直接丢 Vercel / Nginx，无需构建。
