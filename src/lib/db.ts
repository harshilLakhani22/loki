// ============================================================
// SQLite Database — Sessions & Conversation Logs
// ============================================================

import Database from "better-sqlite3";
import path from "path";
import { ConversationMessage, Session } from "./types";

const DB_PATH = path.join(process.cwd(), "loki.db");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
    if (!_db) {
        _db = new Database(DB_PATH);
        _db.pragma("journal_mode = WAL");
        initializeDb(_db);
    }
    return _db;
}

function initializeDb(db: Database.Database) {
    db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'New Session',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      agent TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      metadata TEXT,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
    CREATE INDEX IF NOT EXISTS idx_messages_agent ON messages(agent);
    CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp);
  `);
}

// ---- Session Operations ----

export function createSession(id: string, title?: string): Session {
    const now = Date.now();
    const db = getDb();
    db.prepare(
        "INSERT INTO sessions (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)"
    ).run(id, title || "New Session", now, now);

    return { id, title: title || "New Session", createdAt: now, updatedAt: now };
}

export function getSession(id: string): Session | undefined {
    const db = getDb();
    const row = db
        .prepare("SELECT * FROM sessions WHERE id = ?")
        .get(id) as Record<string, unknown> | undefined;

    if (!row) return undefined;
    return {
        id: row.id as string,
        title: row.title as string,
        createdAt: row.created_at as number,
        updatedAt: row.updated_at as number,
    };
}

export function getAllSessions(): Session[] {
    const db = getDb();
    const rows = db
        .prepare("SELECT * FROM sessions ORDER BY updated_at DESC")
        .all() as Record<string, unknown>[];

    return rows.map((row) => ({
        id: row.id as string,
        title: row.title as string,
        createdAt: row.created_at as number,
        updatedAt: row.updated_at as number,
    }));
}

export function updateSessionTitle(id: string, title: string) {
    const db = getDb();
    db.prepare("UPDATE sessions SET title = ?, updated_at = ? WHERE id = ?").run(
        title,
        Date.now(),
        id
    );
}

// ---- Message Operations ----

export function saveMessage(msg: ConversationMessage) {
    const db = getDb();
    db.prepare(
        `INSERT INTO messages (id, session_id, agent, role, content, timestamp, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
        msg.id,
        msg.sessionId,
        msg.agent,
        msg.role,
        msg.content,
        msg.timestamp,
        msg.metadata ? JSON.stringify(msg.metadata) : null
    );

    // Update session's updated_at
    db.prepare("UPDATE sessions SET updated_at = ? WHERE id = ?").run(
        msg.timestamp,
        msg.sessionId
    );
}

export function getSessionMessages(sessionId: string): ConversationMessage[] {
    const db = getDb();
    const rows = db
        .prepare(
            "SELECT * FROM messages WHERE session_id = ? ORDER BY timestamp ASC"
        )
        .all(sessionId) as Record<string, unknown>[];

    return rows.map((row) => ({
        id: row.id as string,
        sessionId: row.session_id as string,
        agent: row.agent as ConversationMessage["agent"],
        role: row.role as ConversationMessage["role"],
        content: row.content as string,
        timestamp: row.timestamp as number,
        metadata: row.metadata ? JSON.parse(row.metadata as string) : undefined,
    }));
}

export function getAgentMessages(
    sessionId: string,
    agent: string
): ConversationMessage[] {
    const db = getDb();
    const rows = db
        .prepare(
            "SELECT * FROM messages WHERE session_id = ? AND agent = ? ORDER BY timestamp ASC"
        )
        .all(sessionId, agent) as Record<string, unknown>[];

    return rows.map((row) => ({
        id: row.id as string,
        sessionId: row.session_id as string,
        agent: row.agent as ConversationMessage["agent"],
        role: row.role as ConversationMessage["role"],
        content: row.content as string,
        timestamp: row.timestamp as number,
        metadata: row.metadata ? JSON.parse(row.metadata as string) : undefined,
    }));
}
