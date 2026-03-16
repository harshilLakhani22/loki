// ============================================================
// Conversation Logger — Records all agent interactions
// ============================================================

import { v4 as uuidv4 } from "uuid";
import { saveMessage } from "./db";
import { AgentName, ConversationMessage, StreamEvent } from "./types";

export type StreamCallback = (event: StreamEvent) => void;

/**
 * Logger that records agent conversations to the DB
 * and optionally streams events to a callback (for SSE).
 */
export class ConversationLogger {
    private sessionId: string;
    private streamCallback?: StreamCallback;

    constructor(sessionId: string, streamCallback?: StreamCallback) {
        this.sessionId = sessionId;
        this.streamCallback = streamCallback;
    }

    /**
     * Log and persist a message from an agent
     */
    log(
        agent: AgentName,
        role: ConversationMessage["role"],
        content: string,
        metadata?: Record<string, unknown>
    ): ConversationMessage {
        const msg: ConversationMessage = {
            id: uuidv4(),
            sessionId: this.sessionId,
            agent,
            role,
            content,
            timestamp: Date.now(),
            metadata,
        };

        saveMessage(msg);
        return msg;
    }

    /**
     * Stream an event to the dashboard
     */
    stream(
        type: StreamEvent["type"],
        agent: AgentName,
        content: string,
        metadata?: Record<string, unknown>
    ) {
        if (this.streamCallback) {
            this.streamCallback({
                type,
                agent,
                content,
                timestamp: Date.now(),
                metadata,
            });
        }
    }

    /**
     * Log a message AND stream it
     */
    logAndStream(
        agent: AgentName,
        role: ConversationMessage["role"],
        content: string,
        streamType: StreamEvent["type"],
        metadata?: Record<string, unknown>
    ) {
        this.log(agent, role, content, metadata);
        this.stream(streamType, agent, content, metadata);
    }
}
