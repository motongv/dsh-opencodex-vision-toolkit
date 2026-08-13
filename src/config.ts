import z from '@deepseek-ai/schemastery'
import type Schema from '@deepseek-ai/schemastery'

export interface VisionToolkitConfig {
  baseUrl?: string
  model?: string
  language?: 'zh' | 'en'
  timeoutMs?: number
  maxImageBytes?: number
  maxImagePixels?: number
  allowedDirs?: string[]
}

export interface ResolvedVisionToolkitConfig {
  baseUrl: string
  model: string
  language: 'zh' | 'en'
  timeoutMs: number
  maxImageBytes: number
  maxImagePixels: number
  allowedDirs: string[]
}

export const Config: Schema<VisionToolkitConfig> = z.object({
  baseUrl: z.string().default('http://127.0.0.1:10100/v1'),
  model: z.string().default('gpt-5.6-luna'),
  language: z.union(['zh', 'en'] as const).default('zh'),
  timeoutMs: z.number().default(60000),
  maxImageBytes: z.number().default(10485760),
  maxImagePixels: z.number().default(40000000),
  allowedDirs: z.array(z.string()).default([]),
})

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]'])

export function resolveConfig(config: VisionToolkitConfig = {}): ResolvedVisionToolkitConfig {
  const url = new URL(config.baseUrl ?? 'http://127.0.0.1:10100/v1')
  if (url.protocol !== 'http:' || !LOOPBACK.has(url.hostname)) {
    throw new Error('baseUrl must be an HTTP loopback URL because this plugin sends no remote API credential')
  }
  const model = (config.model ?? 'gpt-5.6-luna').trim()
  if (!model) throw new Error('model must not be empty')
  const timeoutMs = config.timeoutMs ?? 60000
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 300000) {
    throw new Error('timeoutMs must be an integer between 1000 and 300000')
  }
  const maxImageBytes = config.maxImageBytes ?? 10485760
  if (!Number.isInteger(maxImageBytes) || maxImageBytes < 1024 || maxImageBytes > 268435456) {
    throw new Error('maxImageBytes must be an integer between 1024 and 268435456')
  }
  const maxImagePixels = config.maxImagePixels ?? 40000000
  if (!Number.isInteger(maxImagePixels) || maxImagePixels < 1 || maxImagePixels > 268435456) {
    throw new Error('maxImagePixels must be an integer between 1 and 268435456')
  }
  return {
    baseUrl: url.toString().replace(/\/$/, ''),
    model,
    language: config.language ?? 'zh',
    timeoutMs,
    maxImageBytes,
    maxImagePixels,
    allowedDirs: (config.allowedDirs ?? []).map(value => value.trim()).filter(Boolean),
  }
}
