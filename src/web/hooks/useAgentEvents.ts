"use client";

import { useEffect, useRef, useState, useCallback } from "react";

export interface AgentEvent {
  agentId: string;
  type: string;
  timestamp: number;
  sessionId: string;
  data: unknown;
}

interface UseAgentEventsOptions {
  agentId?: string;
  onEvent?: (event: AgentEvent) => void;
}

export function useAgentEvents(options: UseAgentEventsOptions = {}) {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const sourceRef = useRef<EventSource | null>(null);

  const connect = useCallback(() => {
    const url = options.agentId
      ? `/api/events/${options.agentId}`
      : "/api/events";

    const source = new EventSource(url);
    sourceRef.current = source;

    source.addEventListener("connected", () => {
      setConnected(true);
    });

    source.addEventListener("agent:event", (e) => {
      const event = JSON.parse(e.data) as AgentEvent;
      setEvents((prev) => [...prev.slice(-200), event]); // Keep last 200
      options.onEvent?.(event);
    });

    source.addEventListener("agent:spawned", (e) => {
      const data = JSON.parse(e.data);
      const event: AgentEvent = {
        agentId: data.agentId,
        type: "spawned",
        timestamp: Date.now(),
        sessionId: "",
        data,
      };
      setEvents((prev) => [...prev.slice(-200), event]);
      options.onEvent?.(event);
    });

    source.addEventListener("agent:done", (e) => {
      const data = JSON.parse(e.data);
      const event: AgentEvent = {
        agentId: data.agentId,
        type: "done",
        timestamp: Date.now(),
        sessionId: "",
        data,
      };
      setEvents((prev) => [...prev.slice(-200), event]);
      options.onEvent?.(event);
    });

    source.addEventListener("agent:error", (e) => {
      const data = JSON.parse(e.data);
      const event: AgentEvent = {
        agentId: data.agentId,
        type: "error",
        timestamp: Date.now(),
        sessionId: "",
        data,
      };
      setEvents((prev) => [...prev.slice(-200), event]);
      options.onEvent?.(event);
    });

    source.onerror = () => {
      setConnected(false);
      source.close();
      // Reconnect after 3s
      setTimeout(connect, 3000);
    };
  }, [options.agentId]);

  useEffect(() => {
    connect();
    return () => {
      sourceRef.current?.close();
    };
  }, [connect]);

  const clearEvents = useCallback(() => setEvents([]), []);

  return { events, connected, clearEvents };
}
