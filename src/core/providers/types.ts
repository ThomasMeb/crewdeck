import { EventEmitter } from "node:events";

export interface AgentConfig {
  projectId: string;
  projectName: string;
  repoPath: string;
  model?: string;
  systemPromptAppend?: string;
  permissionMode?: "default" | "acceptEdits" | "bypassPermissions";
}

export interface AgentEvent {
  type: "message" | "tool_use" | "tool_result" | "thinking" | "error" | "status";
  timestamp: number;
  data: unknown;
}

export abstract class AgentHandle extends EventEmitter {
  abstract readonly id: string;
  abstract readonly sessionId: string;
  abstract readonly status: "idle" | "busy" | "stopped";

  abstract send(message: string): Promise<void>;
  abstract stop(): Promise<void>;
}

export interface AgentProvider {
  readonly name: string;

  spawn(config: AgentConfig): Promise<AgentHandle>;
  resume(sessionId: string, config: AgentConfig): Promise<AgentHandle>;
  listSessions(projectDir: string): Promise<SessionInfo[]>;
}

export interface SessionInfo {
  sessionId: string;
  projectDir: string;
  createdAt: Date;
  lastActiveAt: Date;
}
