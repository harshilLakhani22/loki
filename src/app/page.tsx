"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { AGENTS, AgentName } from "@/lib/types";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { AgentDialog } from "@/components/AgentDialog";

// ============================================================
// Types
// ============================================================

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent: AgentName;
  timestamp: number;
  type?: "message" | "orchestration";
}

interface SessionItem {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

// ============================================================
// Main Dashboard
// ============================================================

export default function Dashboard() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [activeAgent, setActiveAgent] = useState<AgentName | null>(null);
  const [completedAgents, setCompletedAgents] = useState<AgentName[]>([]);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showAgentDialog, setShowAgentDialog] = useState(false);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadSessions = async () => {
    try {
      const res = await fetch("/api/sessions");
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch {
      /* silent */
    }
  };

  const loadSession = useCallback(async (sid: string) => {
    try {
      const res = await fetch(`/api/sessions?sessionId=${sid}`);
      const data = await res.json();
      const msgs: ChatMessage[] = (data.messages || []).map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (m: any) => ({
          id: m.id,
          role: m.role === "user" ? "user" : "assistant",
          content: m.content,
          agent: m.agent,
          timestamp: m.timestamp,
          type: m.metadata?.type === "orchestration" ? "orchestration" : "message",
        })
      );
      setMessages(msgs);
      setSessionId(sid);
      setCompletedAgents([]);
    } catch {
      /* silent */
    }
  }, []);

  const startNewSession = () => {
    setMessages([]);
    setSessionId(null);
    setActiveAgent(null);
    setCompletedAgents([]);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: input.trim(),
      agent: "loki",
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    setActiveAgent("loki");
    setCompletedAgents([]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage.content, sessionId }),
      });

      if (!response.ok) throw new Error("Failed to send message");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No response stream");

      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        let eventType = "";
        for (const line of lines) {
          if (line.startsWith("event: ")) {
            eventType = line.slice(7);
          } else if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              handleSSEEvent(eventType, data);
            } catch {
              /* skip */
            }
          }
        }
      }

      loadSessions();
    } catch (error) {
      console.error("Chat error:", error);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Something went wrong. Make sure OpenClaw is running and try again.",
          agent: "loki",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsLoading(false);
      setActiveAgent(null);
    }
  };

  const handleSSEEvent = (type: string, data: Record<string, unknown>) => {
    switch (type) {
      case "session":
        setSessionId(data.sessionId as string);
        break;
      case "loki_thinking":
        // Real-time orchestration message from Loki
        if (data.nextAgent && data.nextAgent !== "__end__") {
          setActiveAgent(data.nextAgent as AgentName);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: data.message as string,
            agent: "loki",
            timestamp: data.timestamp as number,
            type: "orchestration",
          },
        ]);
        break;
      case "delegation":
        // Agent finished work — show inline
        setCompletedAgents((prev) => [...prev, data.agent as AgentName]);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: data.result as string,
            agent: data.agent as AgentName,
            timestamp: data.timestamp as number,
            type: "message",
          },
        ]);
        break;
      case "final_response":
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: data.content as string,
            agent: "loki",
            timestamp: Date.now(),
            type: "message",
          },
        ]);
        setActiveAgent(null);
        break;
      case "error":
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: `Error: ${data.message}`,
            agent: "loki",
            timestamp: Date.now(),
            type: "message",
          },
        ]);
        break;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return "Today";
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg-primary)" }}>
      {/* ── Left Sidebar ── */}
      {showSidebar && (
        <aside
          className="flex w-60 flex-col border-r"
          style={{ borderColor: "var(--border)", background: "var(--bg-secondary)" }}
        >
          {/* Brand */}
          <div className="flex items-center gap-2.5 border-b px-4 py-3" style={{ borderColor: "var(--border)" }}>
            <div
              className="flex h-7 w-7 items-center justify-center rounded-md text-xs"
              style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}
            >
              🧠
            </div>
            <span className="text-sm font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
              Loki
            </span>
          </div>

          {/* New Chat */}
          <div className="p-2">
            <button
              onClick={startNewSession}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors hover:bg-[var(--bg-tertiary)]"
              style={{ color: "var(--text-secondary)", border: "1px solid var(--border)" }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New conversation
            </button>
          </div>

          {/* Sessions */}
          <div className="flex-1 overflow-y-auto px-2 pb-2">
            {sessions.length === 0 ? (
              <p className="px-3 py-8 text-center text-[11px]" style={{ color: "var(--text-muted)" }}>
                No conversations yet
              </p>
            ) : (
              <div className="space-y-0.5">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => loadSession(s.id)}
                    className="w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-[var(--bg-tertiary)]"
                    style={{
                      background: sessionId === s.id ? "var(--bg-tertiary)" : "transparent",
                    }}
                  >
                    <div className="truncate text-xs" style={{ color: sessionId === s.id ? "var(--text-primary)" : "var(--text-secondary)" }}>
                      {s.title}
                    </div>
                    <div className="mt-0.5 text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {formatDate(s.updatedAt)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ── Main Area ── */}
      <div className="flex flex-1 flex-col">
        {/* Navbar */}
        <header
          className="flex h-12 items-center justify-between border-b px-4"
          style={{ borderColor: "var(--border)", background: "var(--bg-secondary)" }}
        >
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSidebar(!showSidebar)}
              className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-tertiary)]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
                <path d="M3 12h18M3 6h18M3 18h18" />
              </svg>
            </button>
            {!showSidebar && (
              <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>Loki</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Active agent indicator */}
            {activeAgent && isLoading && (
              <div
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1"
                style={{ border: `1px solid ${AGENTS[activeAgent].color}30`, background: `${AGENTS[activeAgent].color}08` }}
              >
                <span className="animate-spin-slow text-xs">{AGENTS[activeAgent].icon}</span>
                <span className="text-[11px] font-medium" style={{ color: AGENTS[activeAgent].color }}>
                  {AGENTS[activeAgent].displayName}
                </span>
              </div>
            )}

            {/* Agents button */}
            <button
              onClick={() => setShowAgentDialog(true)}
              className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-tertiary)]"
              style={{ color: "var(--text-secondary)", border: "1px solid var(--border)" }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              Agents
            </button>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto">
          {messages.length === 0 && !isLoading ? (
            /* Empty State */
            <div className="flex h-full flex-col items-center justify-center px-4">
              <div className="mb-4 text-3xl">🧠</div>
              <h2 className="mb-1.5 text-lg font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
                What can I help you build?
              </h2>
              <p className="mb-8 max-w-sm text-center text-xs" style={{ color: "var(--text-muted)" }}>
                I orchestrate a team of AI agents — researchers, designers, developers, and auditors — to help you build websites.
              </p>
              <div className="grid w-full max-w-md grid-cols-2 gap-2">
                {[
                  "Research best practices for a SaaS landing page",
                  "Write SEO content for a portfolio website",
                  "Design a hero section for a tech startup",
                  "Build a responsive pricing table component",
                ].map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => setInput(suggestion)}
                    className="rounded-md p-3 text-left text-[11px] leading-relaxed transition-colors hover:bg-[var(--bg-tertiary)]"
                    style={{ color: "var(--text-secondary)", border: "1px solid var(--border)" }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Messages */
            <div className="mx-auto max-w-3xl px-4 py-6 space-y-1">
              {messages.map((msg, idx) => {
                const isLoki = msg.agent === "loki";
                const agentInfo = AGENTS[msg.agent];
                const isOrchestration = msg.type === "orchestration";
                const isDelegation = msg.role === "assistant" && !isLoki && !isOrchestration;
                // Check if previous message was from a different agent to show delegation header
                const prevMsg = idx > 0 ? messages[idx - 1] : null;
                const showDelegationHeader = isDelegation && (!prevMsg || prevMsg.role === "user" || prevMsg.agent !== msg.agent || prevMsg.type === "orchestration");
                const showSynthesisHeader = msg.role === "assistant" && isLoki && !isOrchestration && idx > 0 && messages.slice(0, idx).some(m => m.role === "assistant" && m.agent !== "loki" && m.type !== "orchestration");

                return (
                  <div key={msg.id} className="animate-fade-in-up">
                    {msg.role === "user" ? (
                      /* User message */
                      <div className="flex justify-end mb-4">
                        <div
                          className="max-w-[75%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm"
                          style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
                        >
                          {msg.content}
                        </div>
                      </div>
                    ) : isOrchestration ? (
                      /* Loki orchestration message — subtle system message */
                      <div className="mb-3 flex items-start gap-2 px-2 py-2">
                        <span className="text-xs mt-0.5">🧠</span>
                        <div>
                          <span className="text-[11px] italic" style={{ color: "var(--text-muted)" }}>
                            <MarkdownRenderer content={msg.content} />
                          </span>
                        </div>
                      </div>
                    ) : isDelegation ? (
                      /* Agent delegation message — colored left border */
                      <div className="mb-4">
                        {showDelegationHeader && (
                          <div className="flex items-center gap-1.5 mb-2 ml-1">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
                              <path d="M7 17l9.2-9.2M17 17V7H7" />
                            </svg>
                            <span className="text-[10px] uppercase tracking-wider font-medium" style={{ color: "var(--text-muted)" }}>
                              Delegated to {agentInfo.displayName}
                            </span>
                          </div>
                        )}
                        <div
                          className="rounded-lg px-4 py-3"
                          style={{
                            borderLeft: `3px solid ${agentInfo.color}`,
                            background: `${agentInfo.color}06`,
                          }}
                        >
                          {/* Agent header */}
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm">{agentInfo.icon}</span>
                            <span className="text-xs font-semibold" style={{ color: agentInfo.color }}>
                              {agentInfo.displayName}
                            </span>
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded-full font-medium"
                              style={{ background: `${agentInfo.color}15`, color: agentInfo.color, border: `1px solid ${agentInfo.color}25` }}
                            >
                              {agentInfo.codename}
                            </span>
                            <span className="text-[10px] ml-auto" style={{ color: "var(--text-muted)" }}>
                              {formatTime(msg.timestamp)}
                            </span>
                          </div>
                          {/* Content */}
                          <div className="text-sm">
                            <MarkdownRenderer content={msg.content} />
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Loki message — synthesis or direct response */
                      <div className="mb-5">
                        {showSynthesisHeader && (
                          <div className="flex items-center gap-1.5 mb-2 ml-1">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
                              <path d="M12 3v18M3 12h18" />
                            </svg>
                            <span className="text-[10px] uppercase tracking-wider font-medium" style={{ color: "var(--text-muted)" }}>
                              Synthesized response
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 mb-1.5 pl-1">
                          <span className="text-xs">{agentInfo.icon}</span>
                          <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                            {agentInfo.displayName}
                          </span>
                          <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>
                        <div className="pl-6">
                          <MarkdownRenderer content={msg.content} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Loading */}
              {isLoading && (
                <div className="animate-fade-in-up mb-4">
                  <div className="flex items-center gap-2 pl-1">
                    <span className="animate-spin-slow text-xs">
                      {activeAgent ? AGENTS[activeAgent].icon : "🧠"}
                    </span>
                    <span className="text-xs font-medium" style={{ color: activeAgent ? AGENTS[activeAgent].color : "var(--text-muted)" }}>
                      {activeAgent ? AGENTS[activeAgent].displayName : "Loki"}
                    </span>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>is thinking...</span>
                  </div>
                  <div className="mt-2 pl-6 flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ background: "var(--text-muted)" }} />
                    <span className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ background: "var(--text-muted)", animationDelay: "150ms" }} />
                    <span className="h-1.5 w-1.5 rounded-full animate-pulse" style={{ background: "var(--text-muted)", animationDelay: "300ms" }} />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t px-4 py-3" style={{ borderColor: "var(--border)", background: "var(--bg-secondary)" }}>
          <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl items-end gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Send a message..."
              rows={1}
              className="w-full resize-none rounded-lg px-3.5 py-2.5 text-sm outline-none transition-colors"
              style={{ background: "var(--bg-primary)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-all hover:opacity-80 disabled:opacity-30"
              style={{ background: "var(--text-primary)", color: "var(--bg-primary)" }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M22 2L11 13" />
                <path d="M22 2L15 22L11 13L2 9L22 2Z" />
              </svg>
            </button>
          </form>
        </div>
      </div>

      {/* Agent Dialog */}
      <AgentDialog
        open={showAgentDialog}
        onClose={() => setShowAgentDialog(false)}
        activeAgent={activeAgent}
        completedAgents={completedAgents}
      />
    </div>
  );
}
