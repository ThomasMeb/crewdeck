import { EventEmitter } from "node:events";
import {
  query,
  listSessions as sdkListSessions,
  type SDKMessage,
  type Query as SDKQuery,
} from "@anthropic-ai/claude-agent-sdk";
import type { AgentConfig, AgentEvent, AgentHandle, AgentProvider, SessionInfo } from "./types.js";

/**
 * Uses the V1 `query()` API which is stable and supports all options.
 * The V2 preview (unstable_v2_createSession) lacks cwd, systemPrompt, tools, settingSources.
 * We wrap V1 to provide a clean send/stream abstraction.
 */

class ClaudeV1Handle extends EventEmitter implements AgentHandle {
  readonly id: string;
  private _sessionId: string = "";
  private _status: "idle" | "busy" | "stopped" | "error" = "idle";
  private config: AgentConfig;
  private abortController: AbortController;
  private activeQuery: SDKQuery | null = null;

  constructor(id: string, config: AgentConfig, abortController: AbortController) {
    super();
    this.id = id;
    this.config = config;
    this.abortController = abortController;
  }

  get sessionId() {
    return this._sessionId;
  }

  get status() {
    return this._status;
  }

  async send(message: string): Promise<void> {
    if (this._status === "stopped") throw new Error("Agent is stopped");
    this._status = "busy";
    this.emitEvent("status", { status: "busy", message });

    try {
      const q = query({
        prompt: message,
        options: {
          model: this.config.model || "claude-sonnet-4-6",
          systemPrompt: {
            type: "preset",
            preset: "claude_code",
            append: this.config.systemPromptAppend ??
              `You are working on the project "${this.config.projectName}". Focus on the task given.`,
          },
          cwd: this.config.repoPath,
          tools: { type: "preset", preset: "claude_code" },
          permissionMode: this.config.permissionMode || "bypassPermissions",
          settingSources: ["project"],
          abortController: this.abortController,
          // Resume if we already have a session ID
          ...(this._sessionId ? { resume: this._sessionId } : {}),
        },
      });

      this.activeQuery = q;
      await this.consumeStream(q);
      this.activeQuery = null;
    } catch (err) {
      this._status = "error";
      this.emitEvent("error", { error: String(err) });
      this.emit("error", err instanceof Error ? err : new Error(String(err)));
      return;
    }

    this._status = "idle";
    this.emitEvent("status", { status: "idle" });
  }

  private async consumeStream(q: SDKQuery): Promise<void> {
    for await (const msg of q) {
      // Capture session ID from first message
      if (!this._sessionId && msg.session_id) {
        this._sessionId = msg.session_id;
      }
      this.processMessage(msg);
    }
  }

  private processMessage(msg: SDKMessage): void {
    switch (msg.type) {
      case "system":
        this.emitEvent("system", {
          tools: (msg as Record<string, unknown>).tools,
          model: (msg as Record<string, unknown>).model,
        });
        break;

      case "assistant": {
        const content = (msg as Record<string, unknown>).message as {
          content: Array<{ type: string; text?: string; name?: string; input?: unknown }>;
        };
        const textBlocks = content.content.filter((b) => b.type === "text");
        const toolBlocks = content.content.filter((b) => b.type === "tool_use");

        if (textBlocks.length > 0) {
          const text = textBlocks.map((b) => b.text ?? "").join("");
          this.emitEvent("assistant", { text });
        }
        if (toolBlocks.length > 0) {
          for (const tool of toolBlocks) {
            this.emitEvent("tool_use", { name: tool.name, input: tool.input });
          }
        }
        break;
      }

      case "result": {
        const result = msg as Record<string, unknown>;
        this.emitEvent("result", {
          subtype: result.subtype,
          result: result.result,
          duration_ms: result.duration_ms,
          total_cost_usd: result.total_cost_usd,
          num_turns: result.num_turns,
        });
        break;
      }

      default:
        // Forward other events (status, hooks, etc.)
        this.emitEvent(msg.type as AgentEvent["type"], msg);
        break;
    }
  }

  private emitEvent(type: AgentEvent["type"], data: unknown): void {
    const event: AgentEvent = {
      type,
      timestamp: Date.now(),
      sessionId: this._sessionId,
      data,
    };
    this.emit("event", event);
  }

  async stop(): Promise<void> {
    this._status = "stopped";
    if (this.activeQuery) {
      await this.activeQuery.interrupt();
    }
    this.abortController.abort();
    this.emit("done");
  }
}

export class ClaudeV2Provider implements AgentProvider {
  readonly name = "claude-agent-sdk";

  async spawn(config: AgentConfig): Promise<AgentHandle> {
    const abortController = new AbortController();
    const id = `agent_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    return new ClaudeV1Handle(id, config, abortController);
  }

  async resume(sessionId: string, config: AgentConfig): Promise<AgentHandle> {
    const abortController = new AbortController();
    const id = `agent_resumed_${Date.now().toString(36)}`;
    const handle = new ClaudeV1Handle(id, config, abortController);
    // Set the session ID so next send() will resume
    (handle as unknown as { _sessionId: string })._sessionId = sessionId;
    return handle;
  }

  async listSessions(projectDir: string): Promise<SessionInfo[]> {
    const sessions = await sdkListSessions({ dir: projectDir });
    return sessions.map((s) => ({
      sessionId: s.sessionId,
      summary: s.summary,
      lastModified: s.lastModified,
      cwd: s.cwd,
      gitBranch: s.gitBranch,
    }));
  }
}
