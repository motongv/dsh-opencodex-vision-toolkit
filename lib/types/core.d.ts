import type { ResolvedVisionToolkitConfig } from './config.ts';
export interface ImageInfo {
    path: string;
    width: number;
    height: number;
    format: string;
    bytes: number;
}
export interface LocatedMatch {
    label: string;
    box: {
        x1: number;
        y1: number;
        x2: number;
        y2: number;
    };
}
export interface CropResult {
    source: ImageInfo;
    box: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    outputPath: string;
}
export interface PixelDiffResult {
    width: number;
    height: number;
    changedPixels: number;
    totalPixels: number;
    differencePercent: number;
    threshold: number;
    heatmapPath: string;
}
export declare function resolveInputImage(rawPath: string, workspace: string, config: ResolvedVisionToolkitConfig): Promise<ImageInfo>;
export declare function imageDataUrl(image: ImageInfo): Promise<string>;
export declare class OpenCodexVisionClient {
    private readonly config;
    private readonly fetchImpl;
    constructor(config: ResolvedVisionToolkitConfig, fetchImpl?: typeof fetch);
    ask(images: ImageInfo[], prompt: string, signal?: AbortSignal): Promise<string>;
}
export declare function parseLocations(text: string, width: number, height: number): LocatedMatch[];
export declare function cropImage(image: ImageInfo, workspace: string, box: {
    x: number;
    y: number;
    width: number;
    height: number;
}): Promise<CropResult>;
export declare function pixelDiff(reference: ImageInfo, candidate: ImageInfo, workspace: string, threshold?: number): Promise<PixelDiffResult>;
export declare function locatePrompt(target: string, language: 'zh' | 'en'): string;
export declare function describePrompt(question: string | undefined, language: 'zh' | 'en'): string;
export declare function ocrPrompt(language: 'zh' | 'en'): string;
export declare function extensionLooksSupported(path: string): boolean;
//# sourceMappingURL=core.d.ts.map