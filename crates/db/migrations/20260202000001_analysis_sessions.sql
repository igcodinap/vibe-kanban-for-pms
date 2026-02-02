-- Analysis sessions table
CREATE TABLE IF NOT EXISTS analysis_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('idea', 'brief', 'codebase')),
    initial_input TEXT NOT NULL,
    repo_path TEXT,
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'complete', 'archived')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Session messages table
CREATE TABLE IF NOT EXISTS session_messages (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES analysis_sessions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    phase TEXT NOT NULL CHECK (phase IN ('guided', 'freeform', 'tickets')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Generated tickets table
CREATE TABLE IF NOT EXISTS generated_tickets (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES analysis_sessions(id) ON DELETE CASCADE,
    parent_id TEXT REFERENCES generated_tickets(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent', 'high', 'medium', 'low')),
    labels TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pushed')),
    external_id TEXT,
    external_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Integrations table
CREATE TABLE IF NOT EXISTS integrations (
    id TEXT PRIMARY KEY NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('jira', 'linear')),
    project_key TEXT NOT NULL,
    credentials TEXT NOT NULL,
    field_mappings TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_session_messages_session_id ON session_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_generated_tickets_session_id ON generated_tickets(session_id);
CREATE INDEX IF NOT EXISTS idx_analysis_sessions_status ON analysis_sessions(status);
