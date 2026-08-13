import { mkdir, readFile, realpath, stat } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import sharp from 'sharp'
import type { ResolvedVisionToolkitConfig } from './config.ts'

const MIME_BY_FORMAT: Record<string, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
}

export interface ImageInfo {
  path: string
  width: number
  height: number
  format: string
  bytes: number
}

export interface LocatedMatch {
  label: string
  box: { x1: number; y1: number; x2: number; y2: number }
}

export interface CropResult {
  source: ImageInfo
  box: { x: number; y: number; width: number; height: number }
  outputPath: string
}

export interface PixelDiffResult {
  width: number
  height: number
  changedPixels: number
  totalPixels: number
  differencePercent: number
  threshold: number
  heatmapPath: string
}

function isInside(path: string, root: string): boolean {
  const value = relative(root, path)
  return value === '' || (!value.startsWith('..') && !isAbsolute(value))
}

export async function resolveInputImage(
  rawPath: string,
  workspace: string,
  config: ResolvedVisionToolkitConfig,
): Promise<ImageInfo> {
  const roots = await Promise.all([workspace, ...config.allowedDirs].map(async root => realpath(resolve(root))))
  const requested = await realpath(resolve(workspace, rawPath))
  if (!roots.some(root => isInside(requested, root))) {
    throw new Error('image must be inside the session workspace or an explicitly allowed directory')
  }
  const file = await stat(requested)
  if (!file.isFile()) throw new Error('image path must identify a regular file')
  if (file.size > config.maxImageBytes) throw new Error(`image exceeds maxImageBytes (${config.maxImageBytes})`)
  const metadata = await sharp(requested, { animated: false }).metadata()
  if (!metadata.width || !metadata.height || !metadata.format || !MIME_BY_FORMAT[metadata.format]) {
    throw new Error('only valid PNG, JPEG, WebP, and GIF images are supported')
  }
  const pixels = metadata.width * metadata.height
  if (!Number.isSafeInteger(pixels) || pixels > config.maxImagePixels) {
    throw new Error(`image exceeds maxImagePixels (${config.maxImagePixels})`)
  }
  return { path: requested, width: metadata.width, height: metadata.height, format: metadata.format, bytes: file.size }
}

export async function imageDataUrl(image: ImageInfo): Promise<string> {
  const data = await readFile(image.path)
  return `data:${MIME_BY_FORMAT[image.format]};base64,${data.toString('base64')}`
}

function messageText(content: unknown): string {
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  return content
    .flatMap(part => typeof part === 'object' && part !== null && 'text' in part && typeof part.text === 'string' ? [part.text] : [])
    .join('\n')
    .trim()
}

export class OpenCodexVisionClient {
  constructor(private readonly config: ResolvedVisionToolkitConfig, private readonly fetchImpl: typeof fetch = fetch) {}

  async ask(images: ImageInfo[], prompt: string, signal?: AbortSignal): Promise<string> {
    if (images.length === 0) throw new Error('at least one image is required')
    const timeout = AbortSignal.timeout(this.config.timeoutMs)
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
    const content: Array<Record<string, unknown>> = [{ type: 'text', text: prompt }]
    for (const image of images) {
      content.push({ type: 'image_url', image_url: { url: await imageDataUrl(image), detail: 'high' } })
    }
    const response = await this.fetchImpl(`${this.config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer local-loopback-only' },
      body: JSON.stringify({
        model: this.config.model,
        stream: false,
        messages: [{ role: 'user', content }],
      }),
      signal: combined,
    })
    const body = await response.text()
    if (!response.ok) throw new Error(`OpenCodex returned HTTP ${response.status}: ${body.slice(0, 300)}`)
    let parsed: unknown
    try {
      parsed = JSON.parse(body)
    } catch {
      throw new Error('OpenCodex returned invalid JSON')
    }
    const record = parsed as { choices?: Array<{ message?: { content?: unknown } }> }
    const answer = messageText(record.choices?.[0]?.message?.content)
    if (!answer) throw new Error('OpenCodex returned an empty vision answer')
    return answer
  }
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]
  return JSON.parse((fenced ?? text).trim())
}

export function parseLocations(text: string, width: number, height: number): LocatedMatch[] {
  const parsed = extractJson(text)
  if (!Array.isArray(parsed)) throw new Error('vision model did not return a JSON array')
  const matches: LocatedMatch[] = []
  for (const item of parsed) {
    if (typeof item !== 'object' || item === null) continue
    const value = item as { label?: unknown; box_2d?: unknown }
    if (!Array.isArray(value.box_2d) || value.box_2d.length !== 4) continue
    const coordinates = value.box_2d.map(Number)
    if (coordinates.some(number => !Number.isFinite(number))) continue
    let [y1, x1, y2, x2] = coordinates as [number, number, number, number]
    if (x1 > x2) [x1, x2] = [x2, x1]
    if (y1 > y2) [y1, y2] = [y2, y1]
    const box = {
      x1: Math.max(0, Math.min(width, Math.round(x1 / 1000 * width))),
      y1: Math.max(0, Math.min(height, Math.round(y1 / 1000 * height))),
      x2: Math.max(0, Math.min(width, Math.round(x2 / 1000 * width))),
      y2: Math.max(0, Math.min(height, Math.round(y2 / 1000 * height))),
    }
    if (box.x2 <= box.x1 || box.y2 <= box.y1) continue
    matches.push({ label: typeof value.label === 'string' ? value.label : 'match', box })
  }
  return matches
}

async function artifactPath(workspace: string, suffix: string): Promise<string> {
  const directory = join(workspace, '.dsh-opencodex-vision', 'artifacts')
  await mkdir(directory, { recursive: true })
  return join(directory, `${Date.now()}-${randomUUID()}.${suffix}`)
}

export async function cropImage(
  image: ImageInfo,
  workspace: string,
  box: { x: number; y: number; width: number; height: number },
): Promise<CropResult> {
  for (const [name, value] of Object.entries(box)) {
    if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`)
  }
  if (box.width < 1 || box.height < 1 || box.x + box.width > image.width || box.y + box.height > image.height) {
    throw new Error('crop box must stay inside the source image')
  }
  const outputPath = await artifactPath(workspace, 'png')
  await sharp(image.path).extract({ left: box.x, top: box.y, width: box.width, height: box.height }).png().toFile(outputPath)
  return { source: image, box, outputPath }
}

export async function pixelDiff(
  reference: ImageInfo,
  candidate: ImageInfo,
  workspace: string,
  threshold = 16,
): Promise<PixelDiffResult> {
  if (reference.width !== candidate.width || reference.height !== candidate.height) {
    throw new Error('pixel diff requires images with identical dimensions')
  }
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 255) throw new Error('threshold must be an integer from 0 to 255')
  const [left, right] = await Promise.all([
    sharp(reference.path).ensureAlpha().raw().toBuffer(),
    sharp(candidate.path).ensureAlpha().raw().toBuffer(),
  ])
  const heatmap = Buffer.alloc(left.length)
  let changedPixels = 0
  for (let offset = 0; offset < left.length; offset += 4) {
    const changed = Math.max(
      Math.abs((left[offset] ?? 0) - (right[offset] ?? 0)),
      Math.abs((left[offset + 1] ?? 0) - (right[offset + 1] ?? 0)),
      Math.abs((left[offset + 2] ?? 0) - (right[offset + 2] ?? 0)),
      Math.abs((left[offset + 3] ?? 0) - (right[offset + 3] ?? 0)),
    ) > threshold
    if (changed) changedPixels += 1
    heatmap[offset] = 255
    heatmap[offset + 1] = changed ? 0 : 255
    heatmap[offset + 2] = changed ? 0 : 255
    heatmap[offset + 3] = changed ? 220 : 0
  }
  const heatmapPath = await artifactPath(workspace, 'png')
  await sharp(heatmap, { raw: { width: reference.width, height: reference.height, channels: 4 } }).png().toFile(heatmapPath)
  const totalPixels = reference.width * reference.height
  return {
    width: reference.width,
    height: reference.height,
    changedPixels,
    totalPixels,
    differencePercent: Number((changedPixels / totalPixels * 100).toFixed(4)),
    threshold,
    heatmapPath,
  }
}

export function locatePrompt(target: string, language: 'zh' | 'en'): string {
  const suffix = language === 'zh' ? '标签使用简体中文。' : 'Use English labels.'
  return `Locate every visible object matching: ${target}. Return only a JSON array. Each item must contain "box_2d" as [y1,x1,y2,x2] on a 0-1000 grid and "label" as a short string. Return [] when absent. ${suffix}`
}

export function describePrompt(question: string | undefined, language: 'zh' | 'en'): string {
  const instruction = language === 'zh' ? '请使用简体中文。' : 'Respond in English.'
  return `${instruction}\n${question?.trim() || 'Describe the image precisely, including visible text, layout, objects, and any uncertainty.'}`
}

export function ocrPrompt(language: 'zh' | 'en'): string {
  const instruction = language === 'zh' ? '请使用简体中文说明无法辨认的部分。' : 'Use English to mark unreadable parts.'
  return `Transcribe all visible text exactly and preserve reading order. Do not summarize or translate. ${instruction}`
}

export function extensionLooksSupported(path: string): boolean {
  return ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(extname(path).toLowerCase())
}
