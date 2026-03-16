// ============================================================
// File System Tools — Read/Write files for the Developer agent
// ============================================================

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import fs from "fs/promises";
import path from "path";

// Sandbox directory for generated website files
const WORKSPACE_DIR = path.join(process.cwd(), "workspace");

async function ensureWorkspace() {
    try {
        await fs.mkdir(WORKSPACE_DIR, { recursive: true });
    } catch {
        // already exists
    }
}

/**
 * Resolve and validate file path within workspace.
 * Prevents path traversal attacks.
 */
function resolveSafePath(filePath: string): string {
    const resolved = path.resolve(WORKSPACE_DIR, filePath);
    if (!resolved.startsWith(WORKSPACE_DIR)) {
        throw new Error("Path traversal detected — access denied");
    }
    return resolved;
}

export const writeFileTool = tool(
    async ({ filePath, content }) => {
        try {
            await ensureWorkspace();
            const fullPath = resolveSafePath(filePath);
            const dir = path.dirname(fullPath);
            await fs.mkdir(dir, { recursive: true });
            await fs.writeFile(fullPath, content, "utf-8");
            return `✅ File written successfully: ${filePath}`;
        } catch (error) {
            return `❌ Error writing file: ${error instanceof Error ? error.message : "Unknown error"}`;
        }
    },
    {
        name: "write_file",
        description:
            "Write content to a file in the workspace directory. Creates directories automatically. Use this to generate HTML, CSS, JS, and other website files.",
        schema: z.object({
            filePath: z
                .string()
                .describe(
                    "Relative file path within the workspace (e.g., 'index.html', 'styles/main.css', 'components/Hero.tsx')"
                ),
            content: z.string().describe("The full file content to write"),
        }),
    }
);

export const readFileTool = tool(
    async ({ filePath }) => {
        try {
            await ensureWorkspace();
            const fullPath = resolveSafePath(filePath);
            const content = await fs.readFile(fullPath, "utf-8");
            return content;
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === "ENOENT") {
                return `File not found: ${filePath}`;
            }
            return `Error reading file: ${error instanceof Error ? error.message : "Unknown error"}`;
        }
    },
    {
        name: "read_file",
        description:
            "Read the contents of a file from the workspace directory. Use this to review existing code before modifying it.",
        schema: z.object({
            filePath: z
                .string()
                .describe("Relative file path within the workspace to read"),
        }),
    }
);

export const listFilesTool = tool(
    async ({ directory }) => {
        try {
            await ensureWorkspace();
            const fullPath = resolveSafePath(directory || ".");
            const entries = await fs.readdir(fullPath, { withFileTypes: true });

            const items = entries.map((entry) => {
                const type = entry.isDirectory() ? "📁" : "📄";
                return `${type} ${entry.name}`;
            });

            return items.length > 0
                ? `Contents of ${directory || "/"}:\n${items.join("\n")}`
                : `Directory ${directory || "/"} is empty`;
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === "ENOENT") {
                return `Directory not found: ${directory}`;
            }
            return `Error listing files: ${error instanceof Error ? error.message : "Unknown error"}`;
        }
    },
    {
        name: "list_files",
        description:
            "List files and directories in the workspace. Use this to see what files already exist.",
        schema: z.object({
            directory: z
                .string()
                .optional()
                .default(".")
                .describe("Relative directory path to list (default: root workspace)"),
        }),
    }
);
