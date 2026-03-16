"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownRendererProps {
    content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
    return (
        <div className="markdown-content">
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                    // Headings
                    h1: ({ children }) => (
                        <h1 className="text-xl font-bold mt-4 mb-2" style={{ color: "var(--text-primary)" }}>
                            {children}
                        </h1>
                    ),
                    h2: ({ children }) => (
                        <h2 className="text-lg font-bold mt-3 mb-1.5" style={{ color: "var(--text-primary)" }}>
                            {children}
                        </h2>
                    ),
                    h3: ({ children }) => (
                        <h3 className="text-base font-semibold mt-2.5 mb-1" style={{ color: "var(--text-primary)" }}>
                            {children}
                        </h3>
                    ),

                    // Paragraphs
                    p: ({ children }) => (
                        <p className="my-1.5 leading-relaxed text-sm">{children}</p>
                    ),

                    // Links
                    a: ({ href, children }) => (
                        <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline transition-colors hover:opacity-80"
                            style={{ color: "#818CF8" }}
                        >
                            {children}
                        </a>
                    ),

                    // Lists
                    ul: ({ children }) => (
                        <ul className="my-1.5 ml-4 list-disc space-y-0.5 text-sm">{children}</ul>
                    ),
                    ol: ({ children }) => (
                        <ol className="my-1.5 ml-4 list-decimal space-y-0.5 text-sm">{children}</ol>
                    ),
                    li: ({ children }) => <li className="leading-relaxed">{children}</li>,

                    // Code blocks
                    code: ({ className, children, ...props }) => {
                        const isInline = !className;
                        if (isInline) {
                            return (
                                <code
                                    className="rounded px-1.5 py-0.5 text-xs font-mono"
                                    style={{ background: "var(--bg-tertiary)", color: "#F472B6" }}
                                    {...props}
                                >
                                    {children}
                                </code>
                            );
                        }

                        const language = className?.replace("language-", "") || "";
                        return (
                            <div className="my-2 overflow-hidden rounded-lg" style={{ border: "1px solid var(--border)" }}>
                                {language && (
                                    <div
                                        className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider"
                                        style={{ background: "var(--bg-tertiary)", color: "var(--text-muted)", borderBottom: "1px solid var(--border)" }}
                                    >
                                        {language}
                                    </div>
                                )}
                                <pre className="overflow-x-auto p-3 text-xs" style={{ background: "var(--bg-primary)" }}>
                                    <code className={`font-mono ${className || ""}`} {...props}>
                                        {children}
                                    </code>
                                </pre>
                            </div>
                        );
                    },

                    // Blockquotes
                    blockquote: ({ children }) => (
                        <blockquote
                            className="my-2 rounded-r-lg py-1 pl-3 text-sm italic"
                            style={{ borderLeft: "3px solid var(--accent)", background: "var(--bg-tertiary)", color: "var(--text-secondary)" }}
                        >
                            {children}
                        </blockquote>
                    ),

                    // Tables
                    table: ({ children }) => (
                        <div className="my-2 overflow-x-auto rounded-lg" style={{ border: "1px solid var(--border)" }}>
                            <table className="w-full text-xs">{children}</table>
                        </div>
                    ),
                    thead: ({ children }) => (
                        <thead style={{ background: "var(--bg-tertiary)" }}>{children}</thead>
                    ),
                    th: ({ children }) => (
                        <th className="px-3 py-2 text-left font-semibold" style={{ color: "var(--text-primary)", borderBottom: "1px solid var(--border)" }}>
                            {children}
                        </th>
                    ),
                    td: ({ children }) => (
                        <td className="px-3 py-2" style={{ borderBottom: "1px solid var(--border)", color: "var(--text-secondary)" }}>
                            {children}
                        </td>
                    ),

                    // Horizontal rule
                    hr: () => <hr className="my-3" style={{ borderColor: "var(--border)" }} />,

                    // Strong & emphasis
                    strong: ({ children }) => (
                        <strong className="font-bold" style={{ color: "var(--text-primary)" }}>
                            {children}
                        </strong>
                    ),
                    em: ({ children }) => <em className="italic">{children}</em>,
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
}
