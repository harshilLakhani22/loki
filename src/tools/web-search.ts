// ============================================================
// Web Search Tool — DuckDuckGo search (no API key needed)
// ============================================================

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import * as cheerio from "cheerio";

export const webSearchTool = tool(
    async ({ query, maxResults }) => {
        try {
            const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
            const response = await fetch(url, {
                headers: {
                    "User-Agent":
                        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                },
            });

            if (!response.ok) {
                return `Search failed with status ${response.status}`;
            }

            const html = await response.text();
            const $ = cheerio.load(html);

            const results: Array<{ title: string; url: string; snippet: string }> = [];

            $(".result").each((i, el) => {
                if (i >= (maxResults || 5)) return false;

                const title = $(el).find(".result__title a").text().trim();
                const link = $(el).find(".result__title a").attr("href") || "";
                const snippet = $(el).find(".result__snippet").text().trim();

                if (title && snippet) {
                    results.push({
                        title,
                        url: link,
                        snippet,
                    });
                }
            });

            if (results.length === 0) {
                return `No search results found for "${query}". Try different search terms.`;
            }

            return results
                .map(
                    (r, i) =>
                        `${i + 1}. **${r.title}**\n   URL: ${r.url}\n   ${r.snippet}`
                )
                .join("\n\n");
        } catch (error) {
            return `Search error: ${error instanceof Error ? error.message : "Unknown error"}`;
        }
    },
    {
        name: "web_search",
        description:
            "Search the web using DuckDuckGo. Use this to find information about any topic, best practices, examples, competitors, etc.",
        schema: z.object({
            query: z.string().describe("The search query"),
            maxResults: z
                .number()
                .optional()
                .default(5)
                .describe("Maximum number of results to return (default: 5)"),
        }),
    }
);

export const fetchUrlTool = tool(
    async ({ url }) => {
        try {
            const response = await fetch(url, {
                headers: {
                    "User-Agent":
                        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                },
                signal: AbortSignal.timeout(10000),
            });

            if (!response.ok) {
                return `Failed to fetch URL (${response.status}): ${url}`;
            }

            const html = await response.text();
            const $ = cheerio.load(html);

            // Remove scripts, styles, and nav elements
            $("script, style, nav, footer, header, iframe, noscript").remove();

            // Extract main content
            const title = $("title").text().trim();
            const metaDesc =
                $('meta[name="description"]').attr("content")?.trim() || "";
            const body = $("body").text().replace(/\s+/g, " ").trim();

            // Truncate to avoid token overflow
            const truncatedBody = body.slice(0, 3000);

            return `**Title:** ${title}\n**Meta Description:** ${metaDesc}\n\n**Content:**\n${truncatedBody}${body.length > 3000 ? "\n\n... (content truncated)" : ""}`;
        } catch (error) {
            return `Fetch error: ${error instanceof Error ? error.message : "Unknown error"}`;
        }
    },
    {
        name: "fetch_url",
        description:
            "Fetch and extract the text content from a webpage URL. Useful for reading articles, documentation, or analyzing competitor websites.",
        schema: z.object({
            url: z.string().url().describe("The URL to fetch content from"),
        }),
    }
);
