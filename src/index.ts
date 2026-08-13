import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-skill'
import { Config, resolveConfig, type VisionToolkitConfig } from './config.ts'
import { ProgressiveVisionExposure } from './exposure.ts'
import { OPENCODEX_VISION_SKILL } from './skill.ts'
import { createVisionTools } from './tools.ts'

export const name = '@motongv/dsh-opencodex-vision-toolkit'
export const inject = ['tools', 'skills', 'agents']
export { Config }

export async function apply(ctx: Context, config: VisionToolkitConfig = {}): Promise<() => void> {
  const resolved = resolveConfig(config)
  const exposure = new ProgressiveVisionExposure(ctx, () => createVisionTools(resolved))
  const activationDisposer = ctx.tools.register(exposure.activationTool)
  const skillDisposer = ctx.skills.register(OPENCODEX_VISION_SKILL)
  const exposureDisposer = exposure.install()
  ctx.logger.info('%s ready: OpenCodex %s using %s', name, resolved.baseUrl, resolved.model)
  return () => {
    exposureDisposer()
    skillDisposer()
    activationDisposer()
  }
}

export { resolveConfig } from './config.ts'
export { createVisionTools } from './tools.ts'
export * from './core.ts'
