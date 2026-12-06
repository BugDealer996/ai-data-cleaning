# AI Tidy — 粘贴内容清洗

一个完全本地运行的浏览器插件 + 介绍网页。它在你向 AI 网页粘贴内容或上传文件时，剔除「隐形垃圾」（HTML 残留、零宽字符、重复空行、行尾空格），估算节省的 token，并按 **网站 + 对话** 留下轻量记录。支持 PDF、docx、xlsx、pptx 与常见纯文本格式，全部在浏览器本地解析。

**没有网络请求，没有 API 调用，不申请剪贴板权限，不保存任何原文。**

---

## 目录结构

```
.
├── index.html              # 介绍网页入口（GitHub Pages 根路径）
├── styles.css              # 网页样式
├── app.js                  # 网页交互与系统语言自动切换
├── favicon.svg             # 蓝色星星标签页图标
├── ai-data-cleaning-extension.zip  # 网页下载用的插件包
├── extension/              # Chrome MV3 插件
│   ├── manifest.json
│   ├── background.js
│   ├── vendor/                    # 本地 PDF / ZIP 解析依赖（pako、pdf.js）
│   ├── src/
│   │   ├── content.js             # 粘贴与文件上传拦截、清洗、插入
│   │   ├── popup/                 # 开关、站点筛选、历史统计
│   │   └── shared/                # 清洗 / token 估算 / 站点表 / 存储 / 文件解析
│   └── icons/
└── tests/                  # Node 单元测试
```

共享模块使用 UMD 包装：插件里是 `window.AITidy*`，Node 测试里可以直接 `require()`，避免逻辑重复。

---

## 使用方式

### 安装插件

1. 在介绍页点「下载插件 ZIP」，解压得到 `extension/` 文件夹。
2. 打开 Chrome 的 `chrome://extensions`。
3. 打开右上角「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择解压后的 `extension/` 文件夹。
5. 在支持的 AI 页面粘贴内容或上传文件即可；上传文件会自动清洗并转成干净 txt，无需手动粘贴。输入框里的内容在发送前也会再清洗一次，手打或输入法输入同样生效。
6. 也可以点插件图标，在「直接清洗文件」里选文件，立刻看到结果并一键复制。

### 查看介绍页 / 在线演示

线上地址：https://bugdealer996.github.io/ai-data-cleaning/

页面按系统语言自动显示中文或英文，没有手动切换按钮。演示区的清洗、token 估算和历史记录同样只存在本机浏览器里。

### 文件清洗

网页演示区和插件都支持：任意文本文件（txt、md、json、csv、日志、以及 `.py` / `.cpp` / `.go` / `.java` 等源码），以及 PDF、docx、xlsx、pptx。

- 全部在浏览器本地解析，不上传文件。
- 插件在支持的 AI 站点拦截文件选择框与拖拽上传，选中即清洗，生成同名 `.txt` 交给网站；无需先粘贴到任何地方。原格式排版不会保留。
- 粘贴、上传之外，输入框内容在点击发送或按回车前也会本地清洗一遍；手打、输入法或任何方式进入输入框的内容都能覆盖。
- 弹窗内也可直接选文件，清洗结果即时显示并可一键复制；演示区上传文件同样自动清洗。
- 弹窗里可关闭「清洗上传文件」；解析失败时保留原文件，不阻断上传。
- 弹窗与页面提示条是透明毛玻璃卡片：直接透出系统 / 页面的底色并做模糊，底色是什么颜色它就是什么颜色，文字自动适配。
- 扫描版图片 PDF 没有文字层，需先 OCR，暂不支持。

---

## 支持的 AI

默认内置：DeepSeek、ChatGPT、Claude、Kimi、通义千问、文心一言、豆包、Gemini。

新增站点只需在 `extension/src/shared/sites.js` 的 `SITES` 数组里加一条 host 配置，并在 `extension/manifest.json` 的 `matches` / `host_permissions` 里加入对应域名。清洗与统计逻辑无需改动。

---

## 设计要点

- **只在当前 AI 页面生效**：content script 仅注入支持站点，并在捕获阶段处理粘贴、文件上传和发送前输入框清洗。
- **保守降级**：优先 `text/plain`；拿不到才从 `text/html` 提取纯文本；两者都失败则完全不拦截。
- **插入方式**：优先 `document.execCommand('insertText')` 保持光标与撤销栈；失败时回退到 `setRangeText` 或 Range/Selection 操作。
- **token 估算**：本地启发式估算（CJK ≈ 1 token/字，拉丁字符 ≈ 0.25 token/字符），用于观察相对变化，不代表官方计费。
- **轻量记录**：每条记录只有站点 ID、对话 ID、时间戳、token 数字、清洗类型计数和最多 8 个数字字符位置；不保存原文、不保存清洗结果。弹窗「最近清洗」按时间展示这些记录，最多保留 200 条，超出后自动淘汰最旧记录。

---

## 测试

```bash
node --test tests/*.test.cjs
```

覆盖场景包括：零宽字符、HTML 降级提取、连续空行、行尾空格、token 估算、站点与对话分组，以及 docx / xlsx / pptx 的文字提取。

---

## 隐私说明

插件不使用 `clipboardRead` 权限；它只在页面 `paste` 事件里读取 `event.clipboardData`。所有清洗、估算和统计都在本机完成。`chrome.storage.local` / `localStorage` 中不会写入任何文本内容。
