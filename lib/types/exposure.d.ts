import { type ToolDefinition } from '@deepseek-ai/dsh-tools';
import type { Context } from '@deepseek-ai/cordis';
export declare const ACTIVATE_TOOL = "opencodex_vision_activate";
export declare class ProgressiveVisionExposure {
    private readonly ctx;
    private readonly createTools;
    readonly activationTool: ToolDefinition;
    private readonly states;
    private installed;
    constructor(ctx: Context, createTools: () => ToolDefinition[]);
    install(): () => void;
    private attach;
    private detach;
    private activate;
}
//# sourceMappingURL=exposure.d.ts.map