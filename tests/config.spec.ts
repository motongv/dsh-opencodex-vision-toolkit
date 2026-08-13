import { describe, expect, it } from 'vitest'
import { resolveConfig } from '../src/config.ts'

describe('resolveConfig', () => {
  it('materializes safe loopback defaults', () => {
    const config = resolveConfig()
    expect(config.baseUrl).toBe('http://127.0.0.1:10100/v1')
    expect(config.model).toBe('gpt-5.6-luna')
    expect(config.language).toBe('zh')
  })

  it('rejects remote URLs because no remote credential is sent', () => {
    expect(() => resolveConfig({ baseUrl: 'https://example.com/v1' })).toThrow(/loopback/)
  })

  it('accepts localhost and normalizes one trailing slash', () => {
    expect(resolveConfig({ baseUrl: 'http://localhost:10100/v1/' }).baseUrl).toBe('http://localhost:10100/v1')
  })
})
