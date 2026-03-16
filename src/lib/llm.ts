// ============================================================
// LLM Provider Configuration — OpenClaw Gateway (Gemini 3-flash)
// ============================================================

import { ChatOpenAI } from "@langchain/openai";

/**
 * Creates the LLM instance pointed at the local OpenClaw gateway.
 * OpenClaw exposes an OpenAI-compatible endpoint, so we use ChatOpenAI
 * with a custom baseURL.
 */
export function createLLM(options?: {
    temperature?: number;
    maxTokens?: number;
}) {
    const baseURL = process.env.OPENCLAW_BASE_URL || "http://127.0.0.1:18789/v1";
    const apiKey = process.env.OPENCLAW_API_KEY || "";
    const model = process.env.OPENCLAW_MODEL || "google-antigravity/gemini-3-flash";

    return new ChatOpenAI({
        model,
        temperature: options?.temperature ?? 0.7,
        maxTokens: options?.maxTokens,
        configuration: {
            baseURL,
        },
        apiKey,
    });
}

// Singleton instance for general use
let _defaultLLM: ChatOpenAI | null = null;

export function getDefaultLLM(): ChatOpenAI {
    if (!_defaultLLM) {
        _defaultLLM = createLLM();
    }
    return _defaultLLM;
}
