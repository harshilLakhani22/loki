// ============================================================
// Agent Memory — Context from previous conversations
// ============================================================

import { getDb } from "./db";
import { AgentName } from "./types";

/**
 * Retrieves recent context for an agent from previous sessions.
 * Useful for building continuity across conversations.
 */
export function getAgentMemory(
    agent: AgentName,
    options?: { limit?: number; excludeSessionId?: string }
): string[] {
    const db = getDb();
    const limit = options?.limit || 5;

    let query = `
    SELECT content, timestamp, session_id 
    FROM messages 
    WHERE agent = ? AND role = 'assistant'
  `;
    const params: (string | number)[] = [agent];

    if (options?.excludeSessionId) {
        query += ` AND session_id != ?`;
        params.push(options.excludeSessionId);
    }

    query += ` ORDER BY timestamp DESC LIMIT ?`;
    params.push(limit);

    const rows = db.prepare(query).all(...params) as Array<{
        content: string;
        timestamp: number;
        session_id: string;
    }>;

    return rows.map((r) => r.content);
}

/**
 * Builds a memory context string that can be injected into agent prompts.
 * Returns a summary of the agent's recent work across sessions.
 */
export function buildMemoryContext(
    agent: AgentName,
    currentSessionId: string
): string {
    const memories = getAgentMemory(agent, {
        limit: 3,
        excludeSessionId: currentSessionId,
    });

    if (memories.length === 0) return "";

    const truncated = memories.map((m) =>
        m.length > 500 ? m.slice(0, 500) + "..." : m
    );

    return `\n\n--- MEMORY (Your recent work from previous sessions) ---\n${truncated.join("\n---\n")}\n--- END MEMORY ---`;
}

/**
 * Gets a summary of all sessions for context awareness.
 */
export function getRecentSessionSummaries(limit: number = 5): string {
    const db = getDb();
    const rows = db
        .prepare(
            `SELECT s.title, s.updated_at, COUNT(m.id) as msg_count
       FROM sessions s
       LEFT JOIN messages m ON s.id = m.session_id
       GROUP BY s.id
       ORDER BY s.updated_at DESC
       LIMIT ?`
        )
        .all(limit) as Array<{ title: string; updated_at: number; msg_count: number }>;

    if (rows.length === 0) return "";

    return rows
        .map(
            (r) =>
                `- "${r.title}" (${new Date(r.updated_at).toLocaleDateString()}, ${r.msg_count} messages)`
        )
        .join("\n");
}
