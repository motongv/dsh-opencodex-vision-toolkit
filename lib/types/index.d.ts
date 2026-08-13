import type { Context } from '@deepseek-ai/cordis';
import { Config, type VisionToolkitConfig } from './config.ts';
export declare const name = "@motongv/dsh-opencodex-vision-toolkit";
export declare const inject: string[];
export { Config };
export declare function apply(ctx: Context, config?: VisionToolkitConfig): Promise<() => void>;
export { resolveConfig } from './config.ts';
export { createVisionTools } from './tools.ts';
export * from './core.ts';
//# sourceMappingURL=index.d.ts.map