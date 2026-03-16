// ============================================================
// Main LangGraph Workflow — The multi-agent orchestration graph
// ============================================================

import { StateGraph, END } from "@langchain/langgraph";
import { GraphState } from "./state";
import {
    lokiNode,
    hulkNode,
    thorNode,
    blackWidowNode,
    ironmanNode,
    doctorStrangeNode,
} from "./nodes";

/**
 * Routing function — after Loki decides, route to the right worker.
 */
function routeAfterLoki(
    state: typeof GraphState.State
): string {
    // If Loki has already synthesized (has delegations + decided to end)
    if (state.nextAgent === "__end__") {
        return END;
    }

    // Route to the chosen agent
    const validAgents = [
        "hulk",
        "thor",
        "black-widow",
        "ironman",
        "doctor-strange",
    ];

    if (validAgents.includes(state.nextAgent)) {
        return state.nextAgent;
    }

    // Fallback — shouldn't happen
    return "hulk";
}

/**
 * After a worker finishes, always route back to Loki for synthesis
 */
function routeAfterWorker(): string {
    return "loki";
}

/**
 * Build and return the compiled LangGraph workflow.
 */
export function buildGraph() {
    const workflow = new StateGraph(GraphState)
        // Add all nodes
        .addNode("loki", lokiNode)
        .addNode("hulk", hulkNode)
        .addNode("thor", thorNode)
        .addNode("black-widow", blackWidowNode)
        .addNode("ironman", ironmanNode)
        .addNode("doctor-strange", doctorStrangeNode)

        // Entry: always start at Loki
        .addEdge("__start__", "loki")

        // Loki routes to the appropriate worker (or END)
        .addConditionalEdges("loki", routeAfterLoki, [
            "hulk",
            "thor",
            "black-widow",
            "ironman",
            "doctor-strange",
            END,
        ])

        // All workers route back to Loki after completing
        .addEdge("hulk", "loki")
        .addEdge("thor", "loki")
        .addEdge("black-widow", "loki")
        .addEdge("ironman", "loki")
        .addEdge("doctor-strange", "loki");

    return workflow.compile();
}
