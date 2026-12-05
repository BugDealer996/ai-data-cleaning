# AI Tidy — 粘贴内容清洗

一个完全本地运行的浏览器插件 + 介绍网页。它在你向 AI 网页粘贴内容时，剔除「隐形垃圾」（HTML 残留、零宽字符、重复空行、行尾空格），估算节省的 token，并按 **网站 + 对话** 留下轻量记录。

**没有网络请求，没有 API 调用，不申请剪贴板权限，不保存任何原文。**

---

## 目录结构

```
.
├── index.html              # 介绍网页入口（GitHub Pages 根路径）
├── styles.css              # 网页样式
├── app.js                  # 网页交互与系统语言自动切换
├── favicon.svg             # 蓝色星星标签页图标
├── extension/              # Chrome MV3 插件
│   ├── manifest.json
│   ├── background.js
│   ├── src/
│   │   ├── content.js             # 粘贴拦截、清洗、插入
│   │   ├── popup/                 # 开关、站点筛选、历史统计
│   │   └── shared/                # 清洗 / token 估算 / 站点表 / 存储
│   └── icons/
└── tests/                  # Node 单元测试
```

共享模块使用 UMD 包装：插件里是 `window.AITidy*`，Node 测试里可以直接 `require()`，避免逻辑重复。

---

## 使用方式

### 安装插件

1. 下载本仓库，打开 Chrome 的 `chrome://extensions`。
2. 打开右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择仓库里的 `extension/` 文件夹。
4. 在支持的 AI 页面粘贴内容即可；点插件图标可开关总开关、按站点开关、筛选历史。

### 查看介绍页 / 在线演示

线上地址：https://bugdealer996.github.io/DeepSeek-data-cleaning/

页面按系统语言自动显示中文或英文，没有手动切换按钮。演示区的清洗、token 估算和历史记录同样只存在本机浏览器里。

---

## 支持的 AI

默认内置：DeepSeek、ChatGPT、Claude、Kimi、通义千问、文心一言、豆包、Gemini。

新增站点只需在 `extension/src/shared/sites.js` 的 `SITES` 数组里加一条 host 配置，并在 `extension/manifest.json` 的 `matches` / `host_permissions` 里加入对应域名。清洗与统计逻辑无需改动。

---

## 设计要点

- **只在当前 AI 页面生效**：content script 仅注入支持站点，且只在捕获阶段处理粘贴到 `input` / `textarea` / `contenteditable` 的内容。
- **保守降级**：优先 `text/plain`；拿不到才从 `text/html` 提取纯文本；两者都失败则完全不拦截。
- **插入方式**：优先 `document.execCommand('insertText')` 保持光标与撤销栈；失败时回退到 `setRangeText` 或 Range/Selection 操作。
- **token 估算**：本地启发式估算（CJK ≈ 1 token/字，拉丁字符 ≈ 0.25 token/字符），用于观察相对变化，不代表官方计费。
- **轻量记录**：每条记录只有站点 ID、对话 ID、时间戳和四个数字；不保存原文、不保存清洗结果。最多保留 200 条，超出后自动淘汰最旧记录。

---

## 测试

```bash
node --test tests/*.test.cjs
```

覆盖场景包括：零宽字符、HTML 降级提取、连续空行、行尾空格、token 估算、站点与对话分组。

---

## 隐私说明

插件不使用 `clipboardRead` 权限；它只在页面 `paste` 事件里读取 `event.clipboardData`。所有清洗、估算和统计都在本机完成。`chrome.storage.local` / `localStorage` 中不会写入任何文本内容。
