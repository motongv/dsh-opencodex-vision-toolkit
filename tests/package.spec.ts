import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

describe('package contract', () => {
  it('defines exactly the five promised execution tools', async () => {
    const source = await readFile(new URL('../src/tools.ts', import.meta.url), 'utf8')
    const names = [...source.matchAll(/name: '(vision_[a-z_]+)'/g)].map(match => match[1])
    expect(names).toEqual([
      'vision_describe',
      'vision_ocr',
      'vision_locate',
      'vision_crop',
      'vision_pixel_diff',
    ])
  })

  it('declares one DSH profile bundle row', async () => {
    const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
    expect(patch).toContain("name: '@motongv/dsh-opencodex-vision-toolkit'")
  })
})
