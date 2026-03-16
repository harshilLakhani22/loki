"use client";

import { AGENTS, AgentName } from "@/lib/types";
import { useEffect, useRef } from "react";

interface NetworkVisualizationProps {
    activeAgent: AgentName | null;
    completedAgents: AgentName[];
}

export function NetworkVisualization({ activeAgent, completedAgents }: NetworkVisualizationProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);

        const w = rect.width;
        const h = rect.height;
        const cx = w / 2;
        const cy = h / 2;

        // Agent positions — Loki in center, workers around
        const agents: { name: AgentName; x: number; y: number }[] = [
            { name: "loki", x: cx, y: cy },
            { name: "hulk", x: cx, y: cy - 65 },
            { name: "thor", x: cx + 60, y: cy - 32 },
            { name: "black-widow", x: cx + 60, y: cy + 32 },
            { name: "ironman", x: cx - 60, y: cy + 32 },
            { name: "doctor-strange", x: cx - 60, y: cy - 32 },
        ];

        // Clear
        ctx.clearRect(0, 0, w, h);

        // Draw connections from Loki to all workers
        const loki = agents[0];
        for (let i = 1; i < agents.length; i++) {
            const worker = agents[i];
            const isActive = activeAgent === worker.name;
            const isDone = completedAgents.includes(worker.name);

            ctx.beginPath();
            ctx.moveTo(loki.x, loki.y);
            ctx.lineTo(worker.x, worker.y);
            ctx.strokeStyle = isActive
                ? AGENTS[worker.name].color
                : isDone
                    ? AGENTS[worker.name].color + "66"
                    : "#2a2a3a";
            ctx.lineWidth = isActive ? 2 : 1;
            if (isActive) {
                ctx.setLineDash([4, 4]);
            } else {
                ctx.setLineDash([]);
            }
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Draw agent nodes
        for (const agent of agents) {
            const info = AGENTS[agent.name];
            const isActive = activeAgent === agent.name;
            const isDone = completedAgents.includes(agent.name);
            const isLoki = agent.name === "loki";
            const radius = isLoki ? 20 : 15;

            // Glow effect
            if (isActive) {
                ctx.beginPath();
                ctx.arc(agent.x, agent.y, radius + 6, 0, Math.PI * 2);
                const gradient = ctx.createRadialGradient(
                    agent.x, agent.y, radius,
                    agent.x, agent.y, radius + 8
                );
                gradient.addColorStop(0, info.color + "44");
                gradient.addColorStop(1, "transparent");
                ctx.fillStyle = gradient;
                ctx.fill();
            }

            // Node circle
            ctx.beginPath();
            ctx.arc(agent.x, agent.y, radius, 0, Math.PI * 2);
            ctx.fillStyle = isActive || isDone || isLoki ? info.color + "33" : "#1a1a25";
            ctx.fill();
            ctx.strokeStyle = isActive ? info.color : isDone ? info.color + "88" : "#2a2a3a";
            ctx.lineWidth = isActive ? 2 : 1;
            ctx.stroke();

            // Icon
            ctx.font = `${isLoki ? 16 : 12}px serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "white";
            ctx.fillText(info.icon, agent.x, agent.y);
        }
    }, [activeAgent, completedAgents]);

    return (
        <div className="glass-card p-3">
            <h3
                className="mb-2 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
            >
                Agent Network
            </h3>
            <canvas
                ref={canvasRef}
                className="w-full"
                style={{ height: "170px" }}
            />
            <div className="mt-1 flex flex-wrap justify-center gap-2">
                {(Object.keys(AGENTS) as AgentName[]).map((name) => {
                    const agent = AGENTS[name];
                    const isActive = activeAgent === name;
                    const isDone = completedAgents.includes(name);
                    return (
                        <div key={name} className="flex items-center gap-1">
                            <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{
                                    background: isActive ? agent.color : isDone ? agent.color + "88" : "var(--border)",
                                    boxShadow: isActive ? `0 0 6px ${agent.color}` : "none",
                                }}
                            />
                            <span className="text-[9px]" style={{ color: isActive ? agent.color : "var(--text-muted)" }}>
                                {agent.displayName}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
