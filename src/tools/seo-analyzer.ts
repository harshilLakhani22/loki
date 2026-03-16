// ============================================================
// SEO Analysis Tools — For Thor (SEO Writer) agent
// ============================================================

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import * as cheerio from "cheerio";

export const analyzeSeoTool = tool(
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
                return `Failed to fetch URL (${response.status})`;
            }

            const html = await response.text();
            const $ = cheerio.load(html);

            // Extract SEO-relevant elements
            const title = $("title").text().trim();
            const metaDesc =
                $('meta[name="description"]').attr("content")?.trim() || "";
            const metaKeywords =
                $('meta[name="keywords"]').attr("content")?.trim() || "";
            const canonical =
                $('link[rel="canonical"]').attr("href")?.trim() || "";
            const ogTitle =
                $('meta[property="og:title"]').attr("content")?.trim() || "";
            const ogDesc =
                $('meta[property="og:description"]').attr("content")?.trim() || "";
            const ogImage =
                $('meta[property="og:image"]').attr("content")?.trim() || "";

            // Heading analysis
            const headings: Record<string, string[]> = {};
            for (let i = 1; i <= 6; i++) {
                const tags = $(`h${i}`);
                if (tags.length > 0) {
                    headings[`h${i}`] = [];
                    tags.each((_, el) => {
                        headings[`h${i}`].push($(el).text().trim());
                    });
                }
            }

            // H1 count check
            const h1Count = $("h1").length;

            // Image alt text analysis
            const images = $("img");
            let totalImages = 0;
            let missingAlt = 0;
            images.each((_, el) => {
                totalImages++;
                if (!$(el).attr("alt")) missingAlt++;
            });

            // Internal vs external links
            let internalLinks = 0;
            let externalLinks = 0;
            let nofollowLinks = 0;
            $("a[href]").each((_, el) => {
                const href = $(el).attr("href") || "";
                if (href.startsWith("http") && !href.includes(new URL(url).hostname)) {
                    externalLinks++;
                } else {
                    internalLinks++;
                }
                if ($(el).attr("rel")?.includes("nofollow")) {
                    nofollowLinks++;
                }
            });

            // Word count
            const bodyText = $("body").text().replace(/\s+/g, " ").trim();
            const wordCount = bodyText.split(/\s+/).length;

            // Schema.org structured data
            const jsonLd = $('script[type="application/ld+json"]');
            const hasStructuredData = jsonLd.length > 0;

            // Issues
            const issues: string[] = [];
            if (!title) issues.push("❌ Missing page title");
            else if (title.length < 30)
                issues.push(`⚠️ Title too short (${title.length} chars, aim for 50-60)`);
            else if (title.length > 60)
                issues.push(`⚠️ Title too long (${title.length} chars, aim for 50-60)`);

            if (!metaDesc) issues.push("❌ Missing meta description");
            else if (metaDesc.length < 120)
                issues.push(
                    `⚠️ Meta description too short (${metaDesc.length} chars, aim for 150-160)`
                );
            else if (metaDesc.length > 160)
                issues.push(
                    `⚠️ Meta description too long (${metaDesc.length} chars, aim for 150-160)`
                );

            if (h1Count === 0) issues.push("❌ Missing H1 tag");
            if (h1Count > 1) issues.push(`⚠️ Multiple H1 tags found (${h1Count})`);
            if (missingAlt > 0)
                issues.push(`⚠️ ${missingAlt}/${totalImages} images missing alt text`);
            if (!canonical) issues.push("⚠️ Missing canonical URL");
            if (!ogTitle) issues.push("⚠️ Missing Open Graph title");
            if (!ogDesc) issues.push("⚠️ Missing Open Graph description");
            if (!ogImage) issues.push("⚠️ Missing Open Graph image");
            if (wordCount < 300)
                issues.push(
                    `⚠️ Low word count (${wordCount} words, aim for 300+ for SEO)`
                );
            if (!hasStructuredData)
                issues.push("⚠️ No structured data (Schema.org/JSON-LD)");

            return `## SEO Analysis: ${url}

### Title Tag
${title ? `"${title}" (${title.length} chars)` : "❌ MISSING"}

### Meta Description
${metaDesc ? `"${metaDesc}" (${metaDesc.length} chars)` : "❌ MISSING"}

### Keywords
${metaKeywords || "Not set"}

### Open Graph
- OG Title: ${ogTitle || "Missing"}
- OG Description: ${ogDesc || "Missing"}
- OG Image: ${ogImage || "Missing"}

### Canonical URL
${canonical || "Not set"}

### Heading Structure
${Object.entries(headings)
                    .map(([tag, texts]) => `- **${tag.toUpperCase()}** (${texts.length}): ${texts.slice(0, 3).join(" | ")}`)
                    .join("\n")}
${h1Count === 0 ? "\n❌ No H1 tag found!" : ""}

### Content Stats
- Word count: ${wordCount}
- Images: ${totalImages} (${missingAlt} missing alt text)
- Internal links: ${internalLinks}
- External links: ${externalLinks}
- Nofollow links: ${nofollowLinks}

### Structured Data
${hasStructuredData ? "✅ JSON-LD found" : "⚠️ No structured data"}

### Issues Found (${issues.length})
${issues.length > 0 ? issues.join("\n") : "✅ No major issues found!"}`;
        } catch (error) {
            return `SEO analysis error: ${error instanceof Error ? error.message : "Unknown error"}`;
        }
    },
    {
        name: "analyze_seo",
        description:
            "Analyze a webpage's SEO including title, meta description, headings, images, links, structured data, and Open Graph tags. Returns a detailed report with issues.",
        schema: z.object({
            url: z.string().url().describe("The URL to analyze for SEO"),
        }),
    }
);
