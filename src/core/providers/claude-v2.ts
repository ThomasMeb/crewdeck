import { EventEmitter } from "node:events";
import type { AgentConfig, AgentHandle, AgentProvider, SessionInfo } from "./types.js";

// TODO: import from @anthropic-ai/claude-agent-sdk when available
// import {
//   unstable_v2_createSession,
//   unstable_v2_resumeSession,
//   listSessions,
// } from "@anthropic-ai/claude-agent-sdk";

class ClaudeV2Handle extends EventEmitter implements AgentHandle {
  readonly id: string;
  readonly sessionId: string;
  private _status: "idle" | "busy" | "stopped" = "idle";

  constructor(id: string, sessionId: string) {
    super();
    this.id = id;
    this.sessionId = sessionId;
  }

  get status() {
    return this._status;
  }

  async send(message: string): Promise<void> {
    this._status = "busy";
    this.emit("event", {
      type: "status" as const,
      timestamp: Date.now(),
      data: { status: "busy", message },
    });

    // TODO: session.send(message) + stream events
    // Placeholder for now
    console.log(`[Agent ${this.id}] Received: ${message}`);

    this._status = "idle";
    this.emit("event", {
      type: "status" as const,
      timestamp: Date.now(),
      data: { status: "idle" },
    });
  }

  async stop(): Promise<void> {
    this._status = "stopped";
    // TODO: session.abort() or similar
    this.emit("done");
  }
}

export class ClaudeV2Provider implements AgentProvider {
  readonly name = "claude-agent-sdk-v2";

  async spawn(config: AgentConfig): Promise<AgentHandle> {
    // TODO: Replace with actual SDK call
    // const session = unstable_v2_createSession({
    //   model: config.model || "claude-sonnet-4-6",
    //   systemPrompt: {
    //     type: "preset",
    //     preset: "claude_code",
    //     append: `You are working on project "${config.projectName}".`,
    //   },
    //   cwd: config.repoPath,
    //   tools: { type: "preset", preset: "claude_code" },
    //   permissionMode: config.permissionMode || "acceptEdits",
    //   settingSources: ["project"],
    // });

    const id = `agent-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const sessionId = `session-${id}`;

    console.log(`[ClaudeV2] Spawning agent for project: ${config.projectName}`);
    console.log(`[ClaudeV2] Working directory: ${config.repoPath}`);

    return new ClaudeV2Handle(id, sessionId);
  }

  async resume(sessionId: string, config: AgentConfig): Promise<AgentHandle> {
    // TODO: unstable_v2_resumeSession({ sessionId, cwd: config.repoPath })
    const id = `agent-resumed-${Date.now()}`;
    return new ClaudeV2Handle(id, sessionId);
  }

  async listSessions(_projectDir: string): Promise<SessionInfo[]> {
    // TODO: listSessions() filtered by projectDir
    return [];
  }
}
