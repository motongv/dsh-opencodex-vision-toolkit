import { defineTool } from '@deepseek-ai/dsh-tools';
export const ACTIVATE_TOOL = 'opencodex_vision_activate';
function toolName(definition) {
    const compatible = definition;
    const name = compatible.name ?? compatible.function?.name;
    if (!name)
        throw new Error('DSH returned a tool definition without a name');
    return name;
}
export class ProgressiveVisionExposure {
    ctx;
    createTools;
    activationTool;
    states = new Map();
    installed = false;
    constructor(ctx, createTools) {
        this.ctx = ctx;
        this.createTools = createTools;
        this.activationTool = defineTool({
            name: ACTIVATE_TOOL,
            description: 'Activate OpenCodex visual tools for this Agent after loading the opencodex-vision Skill. This bootstrap disappears after success.',
            parameters: {},
            output: {
                schema: { type: 'json' },
                render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
            },
            execute: async (_args, exec) => {
                if (!exec.agent)
                    throw new Error(`${ACTIVATE_TOOL} requires an Agent session`);
                return this.activate(exec.agent);
            },
        });
    }
    install() {
        if (this.installed)
            throw new Error('progressive vision exposure is already installed');
        this.installed = true;
        const disposers = [
            this.ctx.on('agent/created', ({ agent }) => { this.attach(agent); }),
            this.ctx.on('agent/disposed', ({ agent }) => { this.detach(agent); }),
        ];
        for (const agent of this.ctx.agents.list())
            this.attach(agent);
        return () => {
            if (!this.installed)
                return;
            this.installed = false;
            for (const dispose of disposers.reverse())
                dispose();
            for (const agent of [...this.states.keys()])
                this.detach(agent);
        };
    }
    attach(agent) {
        if (!this.states.has(agent))
            this.states.set(agent, { active: false, toolDisposers: [] });
    }
    detach(agent) {
        const state = this.states.get(agent);
        if (!state)
            return;
        state.hideActivation?.();
        for (const dispose of state.toolDisposers.reverse())
            dispose();
        this.states.delete(agent);
    }
    activate(agent) {
        this.attach(agent);
        const state = this.states.get(agent);
        if (!state)
            throw new Error('failed to create Agent vision state');
        if (state.active)
            return { activated: false, tools: this.createTools().map(toolName) };
        const definitions = this.createTools();
        const registered = [];
        try {
            for (const definition of definitions)
                registered.push(agent.ctx.tools.register(definition));
            state.hideActivation = agent.ctx.tools.restrict({ deny: [ACTIVATE_TOOL] });
            state.active = true;
            state.toolDisposers = registered;
            return { activated: true, tools: definitions.map(toolName) };
        }
        catch (error) {
            for (const dispose of registered.reverse())
                dispose();
            throw error;
        }
    }
}
//# sourceMappingURL=exposure.js.map