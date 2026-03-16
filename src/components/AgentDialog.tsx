"use client";

import { useState } from "react";
import { AGENTS, AgentName } from "@/lib/types";

interface AgentDialogProps {
    open: boolean;
    onClose: () => void;
    activeAgent: AgentName | null;
    completedAgents: AgentName[];
}

const AGENT_TOOLS: Record<AgentName, string[]> = {
    loki: ["routing", "synthesis", "delegation"],
    hulk: ["web_search", "fetch_url"],
    thor: ["web_search", "fetch_url", "analyze_seo"],
    "black-widow": ["web_search", "fetch_url"],
    ironman: ["write_file", "read_file", "list_files", "web_search"],
    "doctor-strange": ["analyze_webpage", "take_screenshot", "analyze_seo", "fetch_url"],
};

const AGENT_DESCRIPTIONS: Record<AgentName, string> = {
    loki: "Analyzes requests and delegates to specialized agents. Synthesizes all results into a unified response.",
    hulk: "Gathers research, competitive analysis, market data, and best practices from across the web.",
    thor: "Writes SEO-optimized content including titles, meta descriptions, headings, and body copy.",
    "black-widow": "Designs layouts, color schemes, typography, and component structures following UX best practices.",
    ironman: "Writes production-ready HTML, CSS, JavaScript, and React components. Manages files in the workspace.",
    "doctor-strange": "Reviews websites for bugs, accessibility issues, performance problems, and SEO compliance.",
};

export function AgentDialog({ open, onClose, activeAgent, completedAgents }: AgentDialogProps) {
    const [expandedAgent, setExpandedAgent] = useState<AgentName | null>(null);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/70" onClick={onClose} />

            {/* Dialog */}
            <div
                className="relative w-full max-w-lg rounded-lg border"
                style={{ background: "#09090b", borderColor: "var(--border)" }}
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--border)" }}>
                    <div>
                        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Agents</h2>
                        <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>6 specialized agents in the network</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-tertiary)]"
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
                            <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Agent List */}
                <div className="max-h-[60vh] overflow-y-auto p-2">
                    {(Object.keys(AGENTS) as AgentName[]).map((name) => {
                        const agent = AGENTS[name];
                        const isActive = activeAgent === name;
                        const isDone = completedAgents.includes(name);
                        const isExpanded = expandedAgent === name;
                        const status = isActive ? "working" : isDone ? "done" : "idle";

                        return (
                            <button
                                key={name}
                                onClick={() => setExpandedAgent(isExpanded ? null : name)}
                                className="w-full rounded-md p-3 text-left transition-colors hover:bg-[var(--bg-tertiary)]"
                                style={isExpanded ? { background: "var(--bg-tertiary)" } : {}}
                            >
                                <div className="flex items-center gap-3">
                                    <span className="text-base">{agent.icon}</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                                                {agent.displayName}
                                            </span>
                                            <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                                                {agent.codename}
                                            </span>
                                        </div>
                                    </div>
                                    <span
                                        className="text-[10px] font-medium uppercase tracking-wider rounded-full px-2 py-0.5"
                                        style={{
                                            color: status === "working" ? agent.color : status === "done" ? "#22c55e" : "var(--text-muted)",
                                            background: status === "working" ? agent.color + "15" : status === "done" ? "#22c55e15" : "transparent",
                                            border: `1px solid ${status === "working" ? agent.color + "40" : status === "done" ? "#22c55e40" : "var(--border)"}`,
                                        }}
                                    >
                                        {status}
                                    </span>
                                </div>

                                {/* Expanded Detail */}
                                {isExpanded && (
                                    <div className="mt-3 space-y-2.5 pl-8">
                                        <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                                            {AGENT_DESCRIPTIONS[name]}
                                        </p>
                                        <div>
                                            <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                                                Tools
                                            </span>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {AGENT_TOOLS[name].map((tool, i) => (
                                                    <span
                                                        key={i}
                                                        className="rounded-md px-2 py-0.5 text-[10px] font-mono"
                                                        style={{ background: "var(--bg-primary)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}
                                                    >
                                                        {tool}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
