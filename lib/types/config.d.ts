import type Schema from '@deepseek-ai/schemastery';
export interface VisionToolkitConfig {
    baseUrl?: string;
    model?: string;
    language?: 'zh' | 'en';
    timeoutMs?: number;
    maxImageBytes?: number;
    maxImagePixels?: number;
    allowedDirs?: string[];
}
export interface ResolvedVisionToolkitConfig {
    baseUrl: string;
    model: string;
    language: 'zh' | 'en';
    timeoutMs: number;
    maxImageBytes: number;
    maxImagePixels: number;
    allowedDirs: string[];
}
export declare const Config: Schema<VisionToolkitConfig>;
export declare function resolveConfig(config?: VisionToolkitConfig): ResolvedVisionToolkitConfig;
//# sourceMappingURL=config.d.ts.map