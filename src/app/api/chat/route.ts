// ============================================================
// Chat API Route — Real-time SSE streaming with graph.stream()
// ============================================================

import { NextRequest } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { buildGraph } from "@/graph/workflow";
import { createSession, getSession, saveMessage, updateSessionTitle } from "@/lib/db";
import { AgentName, ConversationMessage } from "@/lib/types";
import { HumanMessage } from "@langchain/core/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    const body = await req.json();
    const { message, sessionId: existingSessionId } = body as {
        message: string;
        sessionId?: string;
    };

    if (!message) {
        return new Response(JSON.stringify({ error: "Message is required" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
        });
    }

    // Create or get session
    const sessionId = existingSessionId || uuidv4();
    if (!existingSessionId || !getSession(sessionId)) {
        const title = message.slice(0, 60) + (message.length > 60 ? "..." : "");
        createSession(sessionId, title);
    }

    // Save user message
    const userMsg: ConversationMessage = {
        id: uuidv4(),
        sessionId,
        agent: "loki",
        role: "user",
        content: message,
        timestamp: Date.now(),
    };
    saveMessage(userMsg);

    // Create SSE stream
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            const sendEvent = (event: string, data: unknown) => {
                controller.enqueue(
                    encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
                );
            };

            try {
                const graph = buildGraph();

                sendEvent("session", { sessionId });

                // Use graph.stream() for real-time node-by-node execution
                const streamResult = graph.stream(
                    {
                        messages: [new HumanMessage(message)],
                        userRequest: message,
                        sessionId,
                        currentAgent: "loki" as AgentName,
                        nextAgent: "",
                        delegations: [],
                        orchestrationMessage: "",
                    },
                    { streamMode: "updates" }
                );

                let finalContent = "";

                for await (const update of await streamResult) {
                    // Each update is { [nodeName]: nodeOutput }
                    for (const [nodeName, nodeOutput] of Object.entries(update)) {
                        const output = nodeOutput as Record<string, unknown>;

                        if (nodeName === "loki") {
                            // Loki node — send orchestration message
                            if (output.orchestrationMessage) {
                                sendEvent("loki_thinking", {
                                    message: output.orchestrationMessage as string,
                                    nextAgent: output.nextAgent as string,
                                    timestamp: Date.now(),
                                });

                                // Save orchestration message to DB
                                const orchMsg: ConversationMessage = {
                                    id: uuidv4(),
                                    sessionId,
                                    agent: "loki",
                                    role: "assistant",
                                    content: output.orchestrationMessage as string,
                                    timestamp: Date.now(),
                                    metadata: { type: "orchestration" },
                                };
                                saveMessage(orchMsg);
                            }

                            // Check if this is the final synthesis (has messages with content)
                            if (output.nextAgent === "__end__" && output.messages) {
                                const msgs = output.messages as Array<{ content: string }>;
                                const last = msgs[msgs.length - 1];
                                finalContent = typeof last.content === "string"
                                    ? last.content
                                    : JSON.stringify(last.content);
                            }
                        } else {
                            // Worker agent node — send delegation result
                            const delegations = output.delegations as Array<{
                                agent: AgentName;
                                result: string;
                                timestamp: number;
                            }> | undefined;

                            if (delegations && delegations.length > 0) {
                                for (const delegation of delegations) {
                                    sendEvent("delegation", {
                                        agent: delegation.agent,
                                        result: delegation.result,
                                        timestamp: delegation.timestamp,
                                    });

                                    // Save delegation to DB
                                    const delegationMsg: ConversationMessage = {
                                        id: uuidv4(),
                                        sessionId,
                                        agent: delegation.agent,
                                        role: "assistant",
                                        content: delegation.result,
                                        timestamp: delegation.timestamp,
                                    };
                                    saveMessage(delegationMsg);
                                }
                            }
                        }
                    }
                }

                // Send final response
                if (finalContent) {
                    const lokiResponse: ConversationMessage = {
                        id: uuidv4(),
                        sessionId,
                        agent: "loki",
                        role: "assistant",
                        content: finalContent,
                        timestamp: Date.now(),
                    };
                    saveMessage(lokiResponse);

                    sendEvent("final_response", {
                        agent: "loki",
                        content: finalContent,
                        sessionId,
                    });
                }

                // Update session title if new
                if (!existingSessionId) {
                    updateSessionTitle(sessionId, message.slice(0, 60) + (message.length > 60 ? "..." : ""));
                }

                sendEvent("done", {});
            } catch (error) {
                console.error("Graph execution error:", error);
                sendEvent("error", {
                    message: error instanceof Error ? error.message : "An unexpected error occurred",
                });
            } finally {
                controller.close();
            }
        },
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
        },
    });
}
