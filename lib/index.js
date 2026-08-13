import { Config, resolveConfig } from "./config.js";
import { ProgressiveVisionExposure } from "./exposure.js";
import { OPENCODEX_VISION_SKILL } from "./skill.js";
import { createVisionTools } from "./tools.js";
export const name = '@motongv/dsh-opencodex-vision-toolkit';
export const inject = ['tools', 'skills', 'agents'];
export { Config };
export async function apply(ctx, config = {}) {
    const resolved = resolveConfig(config);
    const exposure = new ProgressiveVisionExposure(ctx, () => createVisionTools(resolved));
    const activationDisposer = ctx.tools.register(exposure.activationTool);
    const skillDisposer = ctx.skills.register(OPENCODEX_VISION_SKILL);
    const exposureDisposer = exposure.install();
    ctx.logger.info('%s ready: OpenCodex %s using %s', name, resolved.baseUrl, resolved.model);
    return () => {
        exposureDisposer();
        skillDisposer();
        activationDisposer();
    };
}
export { resolveConfig } from "./config.js";
export { createVisionTools } from "./tools.js";
export * from "./core.js";
//# sourceMappingURL=index.js.map