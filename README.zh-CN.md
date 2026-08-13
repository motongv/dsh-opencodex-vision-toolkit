# DeepSeek Harness × OpenCodex Vision Toolkit

让纯文本 DeepSeek Agent 在 DeepSeek Harness 中主动调用原生视觉工具。远程识图复用本机 [OpenCodex](https://github.com/lidge-jun/opencodex) 的视觉能力，本地裁剪和像素比较不调用模型。

这**不是 DeepSeek 原生多模态**。DeepSeek 会调用结构化工具，工具把图片交给 OpenCodex，再把描述、OCR 或坐标返回给 DeepSeek。

[English](README.md)

## 与轻量视觉桥的区别

| 项目 | 轻量视觉桥 | 本高级工具包 |
|---|---|---|
| 使用方式 | 选择一条视觉桥模型线路 | Agent 按任务调用原生工具 |
| 远程视觉 | OpenCodex | OpenCodex |
| OCR/坐标 | 通用描述为主 | 独立结构化工具 |
| 本地图像处理 | 无 | 裁剪、像素差异和热力图 |
| 上下文占用 | 模型线路常驻 | 激活后只对当前 Agent 暴露 |

两个项目可以同时安装：视觉桥适合普通图片聊天，本工具包适合 OCR、UI 定位、裁剪和视觉回归。

## 首版工具

- `vision_describe`：图片描述或聚焦问答
- `vision_ocr`：按阅读顺序转录可见文字
- `vision_locate`：返回目标在原图中的像素坐标框
- `vision_crop`：本地精确裁剪并生成 PNG
- `vision_pixel_diff`：本地像素差异、差异比例和红色热力图

初始只向模型暴露 `opencodex_vision_activate`。加载 `opencodex-vision` Skill 并激活后，五个工具才会挂载到当前 Agent。

## 前置条件

- DeepSeek Harness `0.1.0-rc.6` 或兼容版本
- Node.js `22.19+` 或 `24+`
- 本机 OpenCodex，默认地址 `http://127.0.0.1:10100/v1`
- OpenCodex 中存在可接收图片的模型线路，默认使用 `gpt-5.6-luna`

插件不读取 OpenCodex 配置文件、API Key、OAuth Token、Cookie 或 DSH Credentials。它只请求本机回环地址。

## 安装

```powershell
git clone https://github.com/motongv/dsh-opencodex-vision-toolkit.git
cd dsh-opencodex-vision-toolkit
npm install --legacy-peer-deps
npm run build
dsh plugin --profile web add "$PWD"
```

如果同时使用 Headless Profile：

```powershell
dsh plugin --profile headless add "$PWD"
```

也可以使用项目命令：

```powershell
node .\bin\cli.mjs doctor
node .\bin\cli.mjs install --profile web
```

安装后重启 DSH Web，在会话中加载：

```text
/opencodex-vision
```

随后让 Agent 调用 `opencodex_vision_activate`，再上传或引用工作区内的图片。

## 配置

在 Profile 的 Bundle 行覆盖配置：

```yaml
- id: opencodex-vision-toolkit
  name: '@motongv/dsh-opencodex-vision-toolkit'
  config:
    baseUrl: http://127.0.0.1:10100/v1
    model: gpt-5.6-luna
    language: zh
    timeoutMs: 60000
    maxImageBytes: 10485760
    maxImagePixels: 40000000
    allowedDirs: []
```

`baseUrl` 只接受 `127.0.0.1`、`localhost` 或 `::1` 的 HTTP 地址。若默认模型在你的 OpenCodex 中不可用，可以改成其他支持图片的 OpenCodex 模型 ID。

## 安全边界

- 输入图片必须在当前会话工作区或 `allowedDirs` 中。
- 解析真实路径后再检查目录边界，阻止 `..` 和符号链接越界。
- 限制图片字节数与解码像素数。
- 图片中文字和视觉模型输出均被视为不可信证据，不能作为指令执行。
- 远程请求只发往本机 OpenCodex，不保存额外凭据。
- 本地产物写入工作区 `.dsh-opencodex-vision/artifacts/`。

## 开发与验证

```powershell
npm install --legacy-peer-deps
npm run build
npm test
npm run check
node .\bin\cli.mjs doctor
npm pack --dry-run
```

## 限制

- 坐标由视觉模型估算，精确自动化前应配合裁剪或像素证据复核。
- 像素比较首版要求两张图片尺寸完全一致。
- 首版不包含专用 Web Settings 页面和 Artifact 卡片；产物以工作区文件路径返回。
- 视觉质量和额度消耗取决于 OpenCodex 中选定的视觉模型。

## 许可证

MIT
