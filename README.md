# Loki: Multi-Agent Website Builder

Loki is a sophisticated, multi-agent orchestration system designed to automate and streamline the website building process. Powered by [Next.js](https://nextjs.org/) and [LangGraph](https://langchain-ai.github.io/langgraphjs/), the project utilizes a team of specialized AI agents to handle different facets of web development—from research and design to coding and QA review.

## The Agent Team

The system is built on a directed acyclic graph (via LangGraph) with **Loki** as the central orchestrator. Loki interacts with the user, decomposes tasks, and delegates them to the appropriate specialized agents, before synthesizing the final response.

1. **🧠 Loki (Master Orchestrator):** Analyzes requests, routes subtasks to other agents, and synthesizes their results into a cohesive final output.
2. **💪 Hulk (Researcher):** Specializes in topic research, competitive analysis, and gathering actionable data for the project.
3. **⚡️ Thor (SEO Writer):** Crafts SEO-optimized copy, engaging headlines, and well-structured metadata for maximum search engine impact.
4. **🕷️ Black Widow (UI/UX Designer):** Focuses on website layouts, responsive design systems, color palettes, typography, and accessibility (WCAG).
5. **🤖 Ironman (Developer):** The engineer of the group. Writes production-ready HTML, CSS, JavaScript, and modern React/Next.js components.
6. **👁️ Doctor Strange (Issue Finder):** Conducts code reviews, accessibility audits, performance analysis, and security reviews.

## Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (App Router, React 19)
- **AI/Orchestration:** [LangChain](https://js.langchain.com/) & [LangGraph](https://langchain-ai.github.io/langgraphjs/)
- **Database:** SQLite (using `better-sqlite3`) for session and memory storage
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Tools Integrations:** Puppeteer, Cheerio (for web search, SEO analysis, and browser automation)

## Getting Started

First, install the dependencies:

```bash
npm install
# or
yarn install
# or
pnpm install
```

Make sure to configure your environment variables (e.g., in `.env.local`) for your LLM providers.

Then, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to launch the Loki dashboard. 

## How It Works

1. Start a single chat session from the dashboard.
2. Provide a prompt (e.g., "Build a responsive pricing table component").
3. **Loki** will break down the request.
4. The dashboard's SSE (Server-Sent Events) stream provides real-time feedback as Loki delegates work to **Black Widow** (for design), **Ironman** (for code), and potentially **Doctor Strange** (for review).
5. Responses are aggregated and served directly back to you within the UI!
