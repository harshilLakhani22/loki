// ============================================================
// Sessions API Route — List sessions & get session messages
// ============================================================

import { NextRequest } from "next/server";
import { getAllSessions, getSessionMessages } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId");

    if (sessionId) {
        // Get messages for a specific session
        const messages = getSessionMessages(sessionId);
        return Response.json({ messages });
    }

    // List all sessions
    const sessions = getAllSessions();
    return Response.json({ sessions });
}
