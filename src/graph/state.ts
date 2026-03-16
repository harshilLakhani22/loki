// ============================================================
// LangGraph State Schema — Shared state flowing through the graph
// ============================================================

import { Annotation, MessagesAnnotation } from "@langchain/langgraph";
import { AgentName } from "@/lib/types";

/**
 * The shared state that flows through the entire agent graph.
 * 
 * - messages: conversation history (from MessagesAnnotation)
 * - currentAgent: which agent is currently active
 * - delegations: record of which agents were called and their results
 * - sessionId: the session this run belongs to
 * - userRequest: the original user input
 */
export const GraphState = Annotation.Root({
    // Inherit the messages array from LangGraph's built-in annotation
    ...MessagesAnnotation.spec,

    // Which agent is currently processing
    currentAgent: Annotation<AgentName>({
        reducer: (_prev, next) => next,
        default: () => "loki",
    }),

    // Track which agents have been delegated to and their results
    delegations: Annotation<
        Array<{ agent: AgentName; result: string; timestamp: number }>
    >({
        reducer: (prev, next) => [...prev, ...next],
        default: () => [],
    }),

    // Session ID for logging
    sessionId: Annotation<string>({
        reducer: (_prev, next) => next,
        default: () => "",
    }),

    // The original user request
    userRequest: Annotation<string>({
        reducer: (_prev, next) => next,
        default: () => "",
    }),

    // Which agent Loki decided to delegate to next (or "__end__" if done)
    nextAgent: Annotation<string>({
        reducer: (_prev, next) => next,
        default: () => "",
    }),

    // Loki's orchestration message — human-readable delegation reasoning
    orchestrationMessage: Annotation<string>({
        reducer: (_prev, next) => next,
        default: () => "",
    }),
});

export type GraphStateType = typeof GraphState.State;
