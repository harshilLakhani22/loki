// ============================================================
// Browser Tool — Headless browser for website analysis
// ============================================================

import { tool } from "@langchain/core/tools";
import { z } from "zod";

export const analyzeWebpageTool = tool(
    async ({ url }) => {
        // Dynamic import to avoid loading puppeteer on every request
        const puppeteer = await import("puppeteer");

        let browser;
        try {
            browser = await puppeteer.default.launch({
                headless: true,
                args: ["--no-sandbox", "--disable-setuid-sandbox"],
            });
            const page = await browser.newPage();
            await page.setViewport({ width: 1280, height: 800 });

            await page.goto(url, { waitUntil: "networkidle2", timeout: 15000 });

            // Gather comprehensive page analysis
            const analysis = await page.evaluate(() => {
                const results: Record<string, unknown> = {};

                // Title & Meta
                results.title = document.title;
                results.metaDescription =
                    document
                        .querySelector('meta[name="description"]')
                        ?.getAttribute("content") || "Missing";
                results.metaViewport =
                    document
                        .querySelector('meta[name="viewport"]')
                        ?.getAttribute("content") || "Missing";
                results.canonical =
                    document
                        .querySelector('link[rel="canonical"]')
                        ?.getAttribute("href") || "Missing";

                // Headings
                const headings: Record<string, string[]> = {};
                for (let i = 1; i <= 6; i++) {
                    const hTags = document.querySelectorAll(`h${i}`);
                    if (hTags.length > 0) {
                        headings[`h${i}`] = Array.from(hTags).map(
                            (h) => (h as HTMLElement).innerText.trim()
                        );
                    }
                }
                results.headings = headings;

                // Images without alt text
                const images = document.querySelectorAll("img");
                const missingAlt = Array.from(images).filter(
                    (img) => !img.getAttribute("alt")
                );
                results.totalImages = images.length;
                results.imagesMissingAlt = missingAlt.length;

                // Links
                const links = document.querySelectorAll("a");
                const externalLinks = Array.from(links).filter(
                    (a) =>
                        a.href &&
                        !a.href.startsWith(window.location.origin) &&
                        a.href.startsWith("http")
                );
                results.totalLinks = links.length;
                results.externalLinks = externalLinks.length;

                // Accessibility checks
                const formsWithoutLabels = document.querySelectorAll(
                    "input:not([aria-label]):not([id])"
                );
                const buttonsWithoutText = Array.from(
                    document.querySelectorAll("button")
                ).filter(
                    (btn) =>
                        !(btn as HTMLElement).innerText.trim() &&
                        !btn.getAttribute("aria-label")
                );
                results.formsWithoutLabels = formsWithoutLabels.length;
                results.buttonsWithoutAccessibleName = buttonsWithoutText.length;

                // Page structure
                results.hasMain = !!document.querySelector("main");
                results.hasNav = !!document.querySelector("nav");
                results.hasFooter = !!document.querySelector("footer");
                results.hasHeader = !!document.querySelector("header");

                // Performance hints
                const scripts = document.querySelectorAll("script[src]");
                const stylesheets = document.querySelectorAll('link[rel="stylesheet"]');
                results.externalScripts = scripts.length;
                results.externalStylesheets = stylesheets.length;

                return results;
            });

            // Get page performance metrics
            const performanceMetrics = await page.metrics();

            return `## Website Analysis: ${url}

### Meta Information
- **Title:** ${analysis.title || "Missing!"}
- **Meta Description:** ${analysis.metaDescription}
- **Viewport:** ${analysis.metaViewport}
- **Canonical:** ${analysis.canonical}

### Heading Structure
${Object.entries(analysis.headings as Record<string, string[]>)
                    .map(([tag, texts]) => `- **${tag.toUpperCase()}:** ${texts.join(", ")}`)
                    .join("\n") || "No headings found!"}

### Images
- Total images: ${analysis.totalImages}
- Missing alt text: ${analysis.imagesMissingAlt} ${(analysis.imagesMissingAlt as number) > 0 ? "⚠️" : "✅"}

### Links
- Total links: ${analysis.totalLinks}
- External links: ${analysis.externalLinks}

### Accessibility
- Forms without labels: ${analysis.formsWithoutLabels} ${(analysis.formsWithoutLabels as number) > 0 ? "⚠️" : "✅"}
- Buttons without accessible name: ${analysis.buttonsWithoutAccessibleName} ${(analysis.buttonsWithoutAccessibleName as number) > 0 ? "⚠️" : "✅"}

### Semantic Structure
- Has \`<main>\`: ${analysis.hasMain ? "✅" : "⚠️ Missing"}
- Has \`<nav>\`: ${analysis.hasNav ? "✅" : "⚠️ Missing"}
- Has \`<header>\`: ${analysis.hasHeader ? "✅" : "⚠️ Missing"}
- Has \`<footer>\`: ${analysis.hasFooter ? "✅" : "⚠️ Missing"}

### Performance
- External scripts: ${analysis.externalScripts}
- External stylesheets: ${analysis.externalStylesheets}
- JS Heap Used: ${Math.round((performanceMetrics.JSHeapUsedSize || 0) / 1024 / 1024)}MB`;
        } catch (error) {
            return `Browser error: ${error instanceof Error ? error.message : "Unknown error"}`;
        } finally {
            if (browser) await browser.close();
        }
    },
    {
        name: "analyze_webpage",
        description:
            "Open a URL in a headless browser and analyze it for SEO, accessibility, performance, and structural issues. Use this to audit existing websites.",
        schema: z.object({
            url: z.string().url().describe("The URL of the website to analyze"),
        }),
    }
);

export const screenshotTool = tool(
    async ({ url, fullPage }) => {
        const puppeteer = await import("puppeteer");
        const path = await import("path");
        const fs = await import("fs/promises");

        let browser;
        try {
            browser = await puppeteer.default.launch({
                headless: true,
                args: ["--no-sandbox", "--disable-setuid-sandbox"],
            });
            const page = await browser.newPage();
            await page.setViewport({ width: 1280, height: 800 });
            await page.goto(url, { waitUntil: "networkidle2", timeout: 15000 });

            const screenshotDir = path.default.join(process.cwd(), "workspace", "screenshots");
            await fs.mkdir(screenshotDir, { recursive: true });

            const filename = `screenshot_${Date.now()}.png`;
            const filepath = path.default.join(screenshotDir, filename);

            await page.screenshot({
                path: filepath,
                fullPage: fullPage ?? false,
            });

            return `✅ Screenshot saved: screenshots/${filename}`;
        } catch (error) {
            return `Screenshot error: ${error instanceof Error ? error.message : "Unknown error"}`;
        } finally {
            if (browser) await browser.close();
        }
    },
    {
        name: "take_screenshot",
        description:
            "Take a screenshot of a webpage using a headless browser. Useful for visual review of websites.",
        schema: z.object({
            url: z.string().url().describe("The URL to screenshot"),
            fullPage: z
                .boolean()
                .optional()
                .default(false)
                .describe("Whether to capture the full page or just the viewport"),
        }),
    }
);
