// ============================================================
// Core Types for Loki Agent Orchestration System
// ============================================================

export type AgentName = "loki" | "hulk" | "thor" | "black-widow" | "ironman" | "doctor-strange";

export interface AgentInfo {
  name: AgentName;
  displayName: string;
  codename: string;
  description: string;
  color: string;
  icon: string;
}

export const AGENTS: Record<AgentName, AgentInfo> = {
  loki: {
    name: "loki",
    displayName: "Loki",
    codename: "Master Orchestrator",
    description: "Receives user requests, delegates to specialized agents, and synthesizes results",
    color: "#6B21A8",
    icon: "🧠",
  },
  hulk: {
    name: "hulk",
    displayName: "Hulk",
    codename: "Researcher",
    description: "Researches topics, gathers reference data, and finds relevant information",
    color: "#16A34A",
    icon: "💪",
  },
  thor: {
    name: "thor",
    displayName: "Thor",
    codename: "SEO Writer",
    description: "Writes SEO-optimized content including titles, meta descriptions, and copy",
    color: "#DC2626",
    icon: "⚡",
  },
  "black-widow": {
    name: "black-widow",
    displayName: "Black Widow",
    codename: "UI/UX Designer",
    description: "Designs layouts, color palettes, typography, and component hierarchy",
    color: "#1D4ED8",
    icon: "🕷️",
  },
  ironman: {
    name: "ironman",
    displayName: "Ironman",
    codename: "Developer",
    description: "Writes production-ready code based on design specs and requirements",
    color: "#B91C1C",
    icon: "🦾",
  },
  "doctor-strange": {
    name: "doctor-strange",
    displayName: "Doctor Strange",
    codename: "Issue Finder",
    description: "Reviews websites, finds bugs, accessibility issues, and suggests improvements",
    color: "#7C3AED",
    icon: "🔮",
  },
};

// Message types for the conversation log
export interface ConversationMessage {
  id: string;
  sessionId: string;
  agent: AgentName;
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

// A session represents one user interaction with the system
export interface Session {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

// SSE event types streamed to the dashboard
export type StreamEventType =
  | "agent_start"
  | "agent_message"
  | "agent_end"
  | "delegation"
  | "final_response"
  | "error";

export interface StreamEvent {
  type: StreamEventType;
  agent: AgentName;
  content: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}
