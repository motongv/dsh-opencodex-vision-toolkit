import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveConfig } from '../src/config.ts'
import {
  OpenCodexVisionClient,
  cropImage,
  parseLocations,
  pixelDiff,
  resolveInputImage,
} from '../src/core.ts'

const roots: string[] = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })))
})

async function workspace() {
  const root = await mkdtemp(join(tmpdir(), 'dsh-ocx-vision-'))
  roots.push(root)
  return root
}

async function solid(path: string, color: { r: number; g: number; b: number }) {
  await sharp({ create: { width: 4, height: 3, channels: 3, background: color } }).png().toFile(path)
}

describe('image safety and local tools', () => {
  it('validates a real image inside the workspace', async () => {
    const root = await workspace()
    await solid(join(root, 'image.png'), { r: 255, g: 0, b: 0 })
    const image = await resolveInputImage('image.png', root, resolveConfig())
    expect(image).toMatchObject({ width: 4, height: 3, format: 'png' })
  })

  it('blocks a valid image outside the workspace', async () => {
    const root = await workspace()
    const outside = await workspace()
    await solid(join(outside, 'outside.png'), { r: 0, g: 0, b: 0 })
    await expect(resolveInputImage(join(outside, 'outside.png'), root, resolveConfig())).rejects.toThrow(/inside/)
  })

  it('creates an exact local crop artifact', async () => {
    const root = await workspace()
    await solid(join(root, 'image.png'), { r: 255, g: 0, b: 0 })
    const image = await resolveInputImage('image.png', root, resolveConfig())
    const result = await cropImage(image, root, { x: 1, y: 1, width: 2, height: 2 })
    const metadata = await sharp(result.outputPath).metadata()
    expect([metadata.width, metadata.height]).toEqual([2, 2])
  })

  it('measures pixel changes and writes a heatmap', async () => {
    const root = await workspace()
    await solid(join(root, 'a.png'), { r: 255, g: 0, b: 0 })
    await solid(join(root, 'b.png'), { r: 0, g: 0, b: 255 })
    const config = resolveConfig()
    const [a, b] = await Promise.all([
      resolveInputImage('a.png', root, config),
      resolveInputImage('b.png', root, config),
    ])
    const result = await pixelDiff(a, b, root)
    expect(result).toMatchObject({ totalPixels: 12, changedPixels: 12, differencePercent: 100 })
    expect((await readFile(result.heatmapPath)).length).toBeGreaterThan(0)
  })
})

describe('OpenCodex protocol', () => {
  it('sends an OpenAI-compatible image_url request and parses text', async () => {
    const root = await workspace()
    await solid(join(root, 'image.png'), { r: 255, g: 0, b: 0 })
    const config = resolveConfig()
    const image = await resolveInputImage('image.png', root, config)
    let requestBody = ''
    const fetchImpl: typeof fetch = async (_url, init) => {
      requestBody = String(init?.body)
      return new Response(JSON.stringify({ choices: [{ message: { content: 'red square' } }] }), { status: 200 })
    }
    const answer = await new OpenCodexVisionClient(config, fetchImpl).ask([image], 'What is shown?')
    expect(answer).toBe('red square')
    const payload = JSON.parse(requestBody)
    expect(payload.model).toBe('gpt-5.6-luna')
    expect(payload.messages[0].content[1].image_url.url).toMatch(/^data:image\/png;base64,/)
  })
})

describe('location parsing', () => {
  it('converts normalized yxyx boxes to original pixels', () => {
    const value = parseLocations('```json\n[{"label":"button","box_2d":[100,200,500,800]}]\n```', 1000, 500)
    expect(value).toEqual([{ label: 'button', box: { x1: 200, y1: 50, x2: 800, y2: 250 } }])
  })

  it('drops empty and invalid boxes', () => {
    expect(parseLocations('[{"box_2d":[0,0,0,0]},{"box_2d":["x",0,1,1]}]', 10, 10)).toEqual([])
  })
})
