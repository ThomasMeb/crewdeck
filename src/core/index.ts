import { Orchestrator } from "./orchestrator.js";
import { ClaudeV2Provider } from "./providers/claude-v2.js";

// Singleton orchestrator instance
let orchestrator: Orchestrator | null = null;

export function getOrchestrator(): Orchestrator {
  if (!orchestrator) {
    orchestrator = new Orchestrator({
      provider: new ClaudeV2Provider(),
      maxConcurrentAgents: 5,
    });
  }
  return orchestrator;
}
