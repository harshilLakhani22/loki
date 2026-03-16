// ============================================================
// Graph Nodes — Agents with tools using LangChain tool-calling
// ============================================================

import {
    HumanMessage,
    SystemMessage,
    AIMessage,
    BaseMessage,
} from "@langchain/core/messages";
import { createLLM } from "@/lib/llm";
import { AGENT_PROMPTS } from "@/agents/prompts";
import { GraphStateType } from "./state";
import { withRetry } from "@/lib/retry";
import { buildMemoryContext } from "@/lib/memory";
import { AgentName } from "@/lib/types";

// Import tools
import { webSearchTool, fetchUrlTool } from "@/tools/web-search";
import { writeFileTool, readFileTool, listFilesTool } from "@/tools/file-system";
import { analyzeWebpageTool, screenshotTool } from "@/tools/browser";
import { analyzeSeoTool } from "@/tools/seo-analyzer";
import { ToolNode } from "@langchain/langgraph/prebuilt";

// ---- Tool assignments per agent ----
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const AGENT_TOOLS: Record<AgentName, any[]> = {
    loki: [],
    hulk: [webSearchTool, fetchUrlTool],
    thor: [webSearchTool, fetchUrlTool, analyzeSeoTool],
    "black-widow": [webSearchTool, fetchUrlTool],
    ironman: [writeFileTool, readFileTool, listFilesTool, webSearchTool],
    "doctor-strange": [analyzeWebpageTool, screenshotTool, analyzeSeoTool, fetchUrlTool],
};


/**
 * Creates a worker agent node that can use tools.
 * Uses an agentic loop: LLM calls tools → tools execute → results go back to LLM → repeat until done.
 */
function createWorkerNode(agentName: AgentName) {
    const agentTools = AGENT_TOOLS[agentName];

    return async (state: GraphStateType): Promise<Partial<GraphStateType>> => {
        const llm = createLLM({ temperature: 0.7 });
        const memoryContext = buildMemoryContext(agentName, state.sessionId);
        const systemPrompt = AGENT_PROMPTS[agentName] + memoryContext;

        let resultContent: string;

        if (agentTools.length > 0) {
            // Bind tools to the LLM
            const llmWithTools = llm.bindTools(agentTools);
            const toolNode = new ToolNode(agentTools);

            // Start the agentic loop
            const currentMessages: BaseMessage[] = [
                new SystemMessage(systemPrompt),
                new HumanMessage(state.userRequest),
            ];

            let maxIterations = 5; // Prevent infinite loops

            while (maxIterations > 0) {
                const response = await withRetry(
                    () => llmWithTools.invoke(currentMessages),
                    { maxRetries: 2, onRetry: (err, attempt) => console.warn(`[${agentName}] Retry ${attempt}: ${err.message}`) }
                );
                currentMessages.push(response);

                // Check if the LLM wants to call tools
                if (
                    response.tool_calls &&
                    response.tool_calls.length > 0
                ) {
                    // Execute the tools
                    const toolResults = await toolNode.invoke({
                        messages: currentMessages,
                    });

                    // Add tool results to the conversation
                    if (toolResults.messages) {
                        currentMessages.push(...toolResults.messages);
                    }

                    maxIterations--;
                } else {
                    // LLM is done — no more tool calls
                    break;
                }
            }

            // Get the final response (last AI message without tool calls)
            const lastAIMessage = currentMessages
                .filter((m) => {
                    if (m._getType() !== "ai") return false;
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const aiMsg = m as any;
                    return !aiMsg.tool_calls || aiMsg.tool_calls.length === 0;
                })
                .pop();

            resultContent = lastAIMessage
                ? typeof lastAIMessage.content === "string"
                    ? lastAIMessage.content
                    : JSON.stringify(lastAIMessage.content)
                : "Agent completed without generating a final response.";
        } else {
            // No tools — simple LLM call
            const response = await withRetry(
                () => llm.invoke([
                    new SystemMessage(systemPrompt),
                    new HumanMessage(state.userRequest),
                ]),
                { maxRetries: 2, onRetry: (err, attempt) => console.warn(`[${agentName}] Retry ${attempt}: ${err.message}`) }
            );

            resultContent =
                typeof response.content === "string"
                    ? response.content
                    : JSON.stringify(response.content);
        }

        return {
            delegations: [
                {
                    agent: agentName,
                    result: resultContent,
                    timestamp: Date.now(),
                },
            ],
            currentAgent: agentName,
        };
    };
}

/**
 * Loki (Supervisor) — decides routing and synthesizes results.
 * Supports multi-agent chaining: after one agent finishes, Loki can send to another.
 */
// Agent name → role label for orchestration messages
const AGENT_ROLES: Record<AgentName, string> = {
    loki: "Master Orchestrator",
    hulk: "Researcher",
    thor: "SEO Writer",
    "black-widow": "UI/UX Designer",
    ironman: "Developer",
    "doctor-strange": "Issue Finder",
};

// Agent name → display name for orchestration messages
const AGENT_DISPLAY: Record<AgentName, string> = {
    loki: "Loki",
    hulk: "Hulk",
    thor: "Thor",
    "black-widow": "Black Widow",
    ironman: "Ironman",
    "doctor-strange": "Doctor Strange",
};

export async function lokiNode(
    state: GraphStateType
): Promise<Partial<GraphStateType>> {
    const llm = createLLM({ temperature: 0.3 });

    // If we already have delegations, Loki decides: delegate more or synthesize?
    if (state.delegations.length > 0) {
        const delegationSummary = state.delegations
            .map(
                (d) =>
                    `--- ${d.agent.toUpperCase()} Results ---\n${d.result}`
            )
            .join("\n\n");

        const delegatedAgents = state.delegations.map((d) => d.agent);
        const lastAgent = state.delegations[state.delegations.length - 1];

        // Ask Loki if more agents are needed
        const decisionPrompt = `You are LOKI, the Master Orchestrator. The user asked:
"${state.userRequest}"

You already delegated to these agents and received results:
${delegationSummary}

Now decide: do you need to delegate to ANOTHER agent, or are you ready to give the final answer?

Available agents you haven't used yet:
${["hulk", "thor", "black-widow", "ironman", "doctor-strange"]
                .filter((a) => !delegatedAgents.includes(a as AgentName))
                .map(
                    (a) =>
                        `- ${a} (${a === "hulk"
                            ? "Researcher"
                            : a === "thor"
                                ? "SEO Writer"
                                : a === "black-widow"
                                    ? "UI/UX Designer"
                                    : a === "ironman"
                                        ? "Developer"
                                        : "Issue Finder"
                        })`
                )
                .join("\n")}

Respond with ONLY one of:
- The name of the next agent to delegate to (e.g., "thor", "ironman")
- "DONE" if you have enough results to give a final answer

Think about whether the user's request genuinely requires another agent. Simple requests may only need one agent.`;

        const decisionResponse = await llm.invoke([
            new SystemMessage("You are LOKI, the Master Orchestrator. Decide which agent to delegate to next, or say DONE."),
            new HumanMessage(decisionPrompt),
        ]);

        const decision =
            typeof decisionResponse.content === "string"
                ? decisionResponse.content.toLowerCase().trim()
                : "";

        // Check if Loki wants to delegate to another agent
        const agentMapping: Record<string, AgentName> = {
            hulk: "hulk",
            thor: "thor",
            "black-widow": "black-widow",
            "black widow": "black-widow",
            blackwidow: "black-widow",
            ironman: "ironman",
            "iron man": "ironman",
            "doctor-strange": "doctor-strange",
            "doctor strange": "doctor-strange",
            doctorstrange: "doctor-strange",
        };

        let nextDelegation: AgentName | null = null;
        for (const [key, value] of Object.entries(agentMapping)) {
            if (decision.includes(key) && !delegatedAgents.includes(value)) {
                nextDelegation = value;
                break;
            }
        }

        if (nextDelegation && state.delegations.length < 4) {
            // Handoff orchestration message
            const handoffMessage = `${AGENT_DISPLAY[lastAgent.agent]} has finished their work. Now delegating to **${AGENT_DISPLAY[nextDelegation]}** (${AGENT_ROLES[nextDelegation]}) to continue...`;

            return {
                currentAgent: "loki",
                nextAgent: nextDelegation,
                orchestrationMessage: handoffMessage,
            };
        }

        // Synthesize all results into final response
        const synthesisResponse = await llm.invoke([
            new SystemMessage(AGENT_PROMPTS.loki),
            new HumanMessage(state.userRequest),
            new AIMessage(
                `I delegated to the following agents and received their results:\n\n${delegationSummary}`
            ),
            new HumanMessage(
                "Now synthesize all the results above into a clear, unified, comprehensive response for the user. Format it nicely with markdown. Credit which agent contributed what."
            ),
        ]);

        const finalContent =
            typeof synthesisResponse.content === "string"
                ? synthesisResponse.content
                : JSON.stringify(synthesisResponse.content);

        return {
            messages: [new AIMessage(finalContent)],
            currentAgent: "loki",
            nextAgent: "__end__",
            orchestrationMessage: "Synthesizing all agent results into a final response...",
        };
    }

    // First time — decide which agent to delegate to first
    const routingPrompt = `${AGENT_PROMPTS.loki}

Based on the user's request, decide which ONE agent to delegate to first.
You MUST respond with EXACTLY one of these agent names and nothing else:
- hulk (for research tasks, gathering info, competitive analysis)
- thor (for SEO/content writing, meta tags, copy)
- black-widow (for UI/UX design, layouts, color schemes)
- ironman (for coding/development, writing HTML/CSS/JS)
- doctor-strange (for website review, bug finding, auditing existing sites)

If the request needs multiple agents, pick the one that should go FIRST (usually research before writing, design before coding).
Respond with ONLY the agent name, nothing else.`;

    const routingResponse = await llm.invoke([
        new SystemMessage(routingPrompt),
        new HumanMessage(state.userRequest),
    ]);

    const rawResponse =
        typeof routingResponse.content === "string"
            ? routingResponse.content
            : JSON.stringify(routingResponse.content);

    const agentMapping: Record<string, AgentName> = {
        hulk: "hulk",
        thor: "thor",
        "black-widow": "black-widow",
        "black widow": "black-widow",
        blackwidow: "black-widow",
        ironman: "ironman",
        "iron man": "ironman",
        "doctor-strange": "doctor-strange",
        "doctor strange": "doctor-strange",
        doctorstrange: "doctor-strange",
    };

    const cleaned = rawResponse.toLowerCase().trim();
    let nextAgent: AgentName = "hulk";

    for (const [key, value] of Object.entries(agentMapping)) {
        if (cleaned.includes(key)) {
            nextAgent = value;
            break;
        }
    }

    // Initial orchestration message
    const orchestrationMessage = `Analyzing your request... Delegating to **${AGENT_DISPLAY[nextAgent]}** (${AGENT_ROLES[nextAgent]}) to get started.`;

    return {
        currentAgent: "loki",
        nextAgent,
        orchestrationMessage,
    };
}

// ---- Worker Agent Nodes (with tools) ----
export const hulkNode = createWorkerNode("hulk");
export const thorNode = createWorkerNode("thor");
export const blackWidowNode = createWorkerNode("black-widow");
export const ironmanNode = createWorkerNode("ironman");
export const doctorStrangeNode = createWorkerNode("doctor-strange");
