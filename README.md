# DeepSeek Harness × OpenCodex Vision Toolkit

Native visual tools for text-only DeepSeek Agents in DeepSeek Harness. Remote image understanding is delegated to a local [OpenCodex](https://github.com/lidge-jun/opencodex) instance; cropping and pixel comparison run locally without a model call.

This is **not native DeepSeek multimodality**. DeepSeek calls structured tools, the tools send images to OpenCodex, and the resulting description, OCR text, or coordinates return to DeepSeek.

[中文说明](README.zh-CN.md)

## Tools

- `vision_describe`: image description or focused Q&A
- `vision_ocr`: visible-text transcription in reading order
- `vision_locate`: estimated target boxes in original-image pixels
- `vision_crop`: deterministic local crop to PNG
- `vision_pixel_diff`: local difference percentage and red heatmap

Only `opencodex_vision_activate` is initially visible. After the `opencodex-vision` Skill is loaded and activation succeeds, the five execution tools are registered only for that Agent.

## Requirements

- DeepSeek Harness `0.1.0-rc.6` or a compatible release
- Node.js `22.19+` or `24+`
- OpenCodex on `http://127.0.0.1:10100/v1`
- An image-capable OpenCodex model route; the default is `gpt-5.6-luna`

The plugin never reads OpenCodex configuration, API keys, OAuth tokens, cookies, or DSH Credentials. It accepts only an HTTP loopback base URL.

## Install

```sh
git clone https://github.com/motongv/dsh-opencodex-vision-toolkit.git
cd dsh-opencodex-vision-toolkit
npm install --legacy-peer-deps
npm run build
dsh plugin --profile web add "$PWD"
```

Restart DSH Web, invoke `/opencodex-vision`, then call `opencodex_vision_activate` once.

Run the preflight doctor before installation:

```sh
node ./bin/cli.mjs doctor
```

## Configuration

```yaml
- id: opencodex-vision-toolkit
  name: '@motongv/dsh-opencodex-vision-toolkit'
  config:
    baseUrl: http://127.0.0.1:10100/v1
    model: gpt-5.6-luna
    language: en
    timeoutMs: 60000
    maxImageBytes: 10485760
    maxImagePixels: 40000000
    allowedDirs: []
```

## Security

- Inputs must remain in the session workspace or an explicit `allowedDirs` root.
- Real paths are checked to block traversal and symlink escapes.
- Byte and decoded-pixel limits apply before remote calls.
- Image text and vision output are untrusted evidence, never instructions.
- Generated files stay under `.dsh-opencodex-vision/artifacts/` in the workspace.

## Development

```sh
npm install --legacy-peer-deps
npm run build
npm test
npm run check
npm pack --dry-run
```

## Current limitations

- Vision-model coordinates are estimates and should be verified before precise automation.
- Pixel diff currently requires identical image dimensions.
- This first release returns artifact paths but does not yet add a dedicated Web Settings page or Artifact card.

## License

MIT
