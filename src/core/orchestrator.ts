import { EventEmitter } from "node:events";
import type { AgentProvider, AgentConfig, AgentHandle, AgentEvent } from "./providers/types.js";

export interface OrchestratorOptions {
  provider: AgentProvider;
  maxConcurrentAgents?: number;
}

export class Orchestrator extends EventEmitter {
  private provider: AgentProvider;
  private agents = new Map<string, AgentHandle>();
  private maxConcurrent: number;

  constructor(options: OrchestratorOptions) {
    super();
    this.provider = options.provider;
    this.maxConcurrent = options.maxConcurrentAgents ?? 5;
  }

  async spawnAgent(config: AgentConfig): Promise<AgentHandle> {
    if (this.agents.size >= this.maxConcurrent) {
      throw new Error(`Max concurrent agents reached (${this.maxConcurrent})`);
    }

    const handle = await this.provider.spawn(config);

    // Forward agent events
    handle.on("event", (event: AgentEvent) => {
      this.emit("agent:event", { agentId: handle.id, ...event });
    });

    handle.on("done", () => {
      this.agents.delete(handle.id);
      this.emit("agent:done", { agentId: handle.id });
    });

    handle.on("error", (error: Error) => {
      this.emit("agent:error", { agentId: handle.id, error });
    });

    this.agents.set(handle.id, handle);
    this.emit("agent:spawned", { agentId: handle.id, projectId: config.projectId });

    return handle;
  }

  async resumeAgent(sessionId: string, config: AgentConfig): Promise<AgentHandle> {
    const handle = await this.provider.resume(sessionId, config);

    handle.on("event", (event: AgentEvent) => {
      this.emit("agent:event", { agentId: handle.id, ...event });
    });

    handle.on("done", () => {
      this.agents.delete(handle.id);
      this.emit("agent:done", { agentId: handle.id });
    });

    handle.on("error", (error: Error) => {
      this.emit("agent:error", { agentId: handle.id, error });
    });

    this.agents.set(handle.id, handle);
    this.emit("agent:resumed", { agentId: handle.id, sessionId });

    return handle;
  }

  async assignTask(agentId: string, instruction: string): Promise<void> {
    const handle = this.getAgent(agentId);
    // Non-blocking: send returns immediately, events stream via SSE
    handle.send(instruction).catch((err) => {
      this.emit("agent:error", { agentId, error: err });
    });
  }

  async chat(agentId: string, message: string): Promise<void> {
    const handle = this.getAgent(agentId);
    handle.send(message).catch((err) => {
      this.emit("agent:error", { agentId, error: err });
    });
  }

  async stopAgent(agentId: string): Promise<void> {
    const handle = this.getAgent(agentId);
    await handle.stop();
    this.agents.delete(agentId);
    this.emit("agent:stopped", { agentId });
  }

  getAgent(agentId: string): AgentHandle {
    const handle = this.agents.get(agentId);
    if (!handle) throw new Error(`Agent ${agentId} not found`);
    return handle;
  }

  listAgents(): { id: string; sessionId: string; status: string }[] {
    return Array.from(this.agents.values()).map((h) => ({
      id: h.id,
      sessionId: h.sessionId,
      status: h.status,
    }));
  }

  async listSessions(projectDir: string) {
    return this.provider.listSessions(projectDir);
  }

  async shutdown(): Promise<void> {
    const stops = Array.from(this.agents.keys()).map((id) => this.stopAgent(id));
    await Promise.allSettled(stops);
  }
}
