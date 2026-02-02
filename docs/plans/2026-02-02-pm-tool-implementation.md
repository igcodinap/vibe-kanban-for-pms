# PM Tool Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Adapt Vibe Kanban into a tool for Product Managers to analyze features and generate Jira/Linear tickets.

**Architecture:** Leverage existing Rust backend (server, db, services) and React frontend. Add new database tables for analysis sessions, new API endpoints, PM-focused UI pages, and Jira/Linear integrations. Repurpose executor pattern for AI analysis prompts.

**Tech Stack:** Rust (axum, sqlx, ts-rs), React (TypeScript, Tailwind), SQLite, MCP for AI calls, Jira REST API, Linear MCP.

---

## Phase 1: Database Foundation

### Task 1: Create Analysis Sessions Migration

**Files:**
- Create: `crates/db/migrations/20260202000001_analysis_sessions.sql`

**Step 1: Write the migration SQL**

```sql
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
```

**Step 2: Verify migration file exists**

Run: `ls -la crates/db/migrations/ | grep analysis`
Expected: `20260202000001_analysis_sessions.sql`

**Step 3: Commit**

```bash
git add crates/db/migrations/20260202000001_analysis_sessions.sql
git commit -m "feat(db): add analysis sessions migration"
```

---

### Task 2: Create Analysis Session Model

**Files:**
- Create: `crates/db/src/models/analysis_session.rs`
- Modify: `crates/db/src/models/mod.rs`

**Step 1: Write the model with derives**

Create `crates/db/src/models/analysis_session.rs`:

```rust
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};
use ts_rs::TS;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, sqlx::Type)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum EntryType {
    Idea,
    Brief,
    Codebase,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, sqlx::Type)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SessionStatus {
    InProgress,
    Complete,
    Archived,
}

#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct AnalysisSession {
    pub id: Uuid,
    pub title: String,
    pub entry_type: EntryType,
    pub initial_input: String,
    pub repo_path: Option<String>,
    pub status: SessionStatus,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct CreateAnalysisSession {
    pub title: String,
    pub entry_type: EntryType,
    pub initial_input: String,
    pub repo_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct UpdateAnalysisSession {
    pub title: Option<String>,
    pub status: Option<SessionStatus>,
}

impl AnalysisSession {
    pub async fn create(
        pool: &SqlitePool,
        id: Uuid,
        data: &CreateAnalysisSession,
    ) -> Result<Self, sqlx::Error> {
        sqlx::query_as!(
            AnalysisSession,
            r#"INSERT INTO analysis_sessions (id, title, entry_type, initial_input, repo_path)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING
                   id as "id: Uuid",
                   title,
                   entry_type as "entry_type: EntryType",
                   initial_input,
                   repo_path,
                   status as "status: SessionStatus",
                   created_at as "created_at: DateTime<Utc>",
                   updated_at as "updated_at: DateTime<Utc>""#,
            id,
            data.title,
            data.entry_type,
            data.initial_input,
            data.repo_path,
        )
        .fetch_one(pool)
        .await
    }

    pub async fn find_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<Self>, sqlx::Error> {
        sqlx::query_as!(
            AnalysisSession,
            r#"SELECT
                   id as "id: Uuid",
                   title,
                   entry_type as "entry_type: EntryType",
                   initial_input,
                   repo_path,
                   status as "status: SessionStatus",
                   created_at as "created_at: DateTime<Utc>",
                   updated_at as "updated_at: DateTime<Utc>"
               FROM analysis_sessions
               WHERE id = $1"#,
            id
        )
        .fetch_optional(pool)
        .await
    }

    pub async fn find_all(pool: &SqlitePool) -> Result<Vec<Self>, sqlx::Error> {
        sqlx::query_as!(
            AnalysisSession,
            r#"SELECT
                   id as "id: Uuid",
                   title,
                   entry_type as "entry_type: EntryType",
                   initial_input,
                   repo_path,
                   status as "status: SessionStatus",
                   created_at as "created_at: DateTime<Utc>",
                   updated_at as "updated_at: DateTime<Utc>"
               FROM analysis_sessions
               ORDER BY updated_at DESC"#
        )
        .fetch_all(pool)
        .await
    }

    pub async fn update(
        pool: &SqlitePool,
        id: Uuid,
        data: &UpdateAnalysisSession,
    ) -> Result<Self, sqlx::Error> {
        let current = Self::find_by_id(pool, id)
            .await?
            .ok_or(sqlx::Error::RowNotFound)?;

        let title = data.title.as_ref().unwrap_or(&current.title);
        let status = data.status.unwrap_or(current.status);

        sqlx::query_as!(
            AnalysisSession,
            r#"UPDATE analysis_sessions
               SET title = $2, status = $3, updated_at = datetime('now')
               WHERE id = $1
               RETURNING
                   id as "id: Uuid",
                   title,
                   entry_type as "entry_type: EntryType",
                   initial_input,
                   repo_path,
                   status as "status: SessionStatus",
                   created_at as "created_at: DateTime<Utc>",
                   updated_at as "updated_at: DateTime<Utc>""#,
            id,
            title,
            status,
        )
        .fetch_one(pool)
        .await
    }

    pub async fn delete(pool: &SqlitePool, id: Uuid) -> Result<(), sqlx::Error> {
        sqlx::query!("DELETE FROM analysis_sessions WHERE id = $1", id)
            .execute(pool)
            .await?;
        Ok(())
    }
}
```

**Step 2: Export model from mod.rs**

Add to `crates/db/src/models/mod.rs`:

```rust
pub mod analysis_session;
pub use analysis_session::*;
```

**Step 3: Run cargo check to verify**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && cargo check -p db`
Expected: Compiles without errors

**Step 4: Commit**

```bash
git add crates/db/src/models/analysis_session.rs crates/db/src/models/mod.rs
git commit -m "feat(db): add AnalysisSession model"
```

---

### Task 3: Create Session Message Model

**Files:**
- Create: `crates/db/src/models/session_message.rs`
- Modify: `crates/db/src/models/mod.rs`

**Step 1: Write the model**

Create `crates/db/src/models/session_message.rs`:

```rust
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};
use ts_rs::TS;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, sqlx::Type)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum MessageRole {
    User,
    Assistant,
    System,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, sqlx::Type)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum MessagePhase {
    Guided,
    Freeform,
    Tickets,
}

#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct SessionMessage {
    pub id: Uuid,
    pub session_id: Uuid,
    pub role: MessageRole,
    pub content: String,
    pub phase: MessagePhase,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct CreateSessionMessage {
    pub session_id: Uuid,
    pub role: MessageRole,
    pub content: String,
    pub phase: MessagePhase,
}

impl SessionMessage {
    pub async fn create(
        pool: &SqlitePool,
        id: Uuid,
        data: &CreateSessionMessage,
    ) -> Result<Self, sqlx::Error> {
        sqlx::query_as!(
            SessionMessage,
            r#"INSERT INTO session_messages (id, session_id, role, content, phase)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING
                   id as "id: Uuid",
                   session_id as "session_id: Uuid",
                   role as "role: MessageRole",
                   content,
                   phase as "phase: MessagePhase",
                   created_at as "created_at: DateTime<Utc>""#,
            id,
            data.session_id,
            data.role,
            data.content,
            data.phase,
        )
        .fetch_one(pool)
        .await
    }

    pub async fn find_by_session_id(
        pool: &SqlitePool,
        session_id: Uuid,
    ) -> Result<Vec<Self>, sqlx::Error> {
        sqlx::query_as!(
            SessionMessage,
            r#"SELECT
                   id as "id: Uuid",
                   session_id as "session_id: Uuid",
                   role as "role: MessageRole",
                   content,
                   phase as "phase: MessagePhase",
                   created_at as "created_at: DateTime<Utc>"
               FROM session_messages
               WHERE session_id = $1
               ORDER BY created_at ASC"#,
            session_id
        )
        .fetch_all(pool)
        .await
    }
}
```

**Step 2: Export model from mod.rs**

Add to `crates/db/src/models/mod.rs`:

```rust
pub mod session_message;
pub use session_message::*;
```

**Step 3: Run cargo check**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && cargo check -p db`
Expected: Compiles without errors

**Step 4: Commit**

```bash
git add crates/db/src/models/session_message.rs crates/db/src/models/mod.rs
git commit -m "feat(db): add SessionMessage model"
```

---

### Task 4: Create Generated Ticket Model

**Files:**
- Create: `crates/db/src/models/generated_ticket.rs`
- Modify: `crates/db/src/models/mod.rs`

**Step 1: Write the model**

Create `crates/db/src/models/generated_ticket.rs`:

```rust
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};
use ts_rs::TS;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, sqlx::Type)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TicketPriority {
    Urgent,
    High,
    Medium,
    Low,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, sqlx::Type)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TicketStatus {
    Draft,
    Pushed,
}

#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct GeneratedTicket {
    pub id: Uuid,
    pub session_id: Uuid,
    pub parent_id: Option<Uuid>,
    pub title: String,
    pub description: String,
    pub priority: TicketPriority,
    #[sqlx(json)]
    pub labels: Vec<String>,
    pub status: TicketStatus,
    pub external_id: Option<String>,
    pub external_url: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct CreateGeneratedTicket {
    pub session_id: Uuid,
    pub parent_id: Option<Uuid>,
    pub title: String,
    pub description: String,
    pub priority: Option<TicketPriority>,
    pub labels: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct UpdateGeneratedTicket {
    pub title: Option<String>,
    pub description: Option<String>,
    pub priority: Option<TicketPriority>,
    pub labels: Option<Vec<String>>,
    pub status: Option<TicketStatus>,
    pub external_id: Option<String>,
    pub external_url: Option<String>,
}

impl GeneratedTicket {
    pub async fn create(
        pool: &SqlitePool,
        id: Uuid,
        data: &CreateGeneratedTicket,
    ) -> Result<Self, sqlx::Error> {
        let priority = data.priority.unwrap_or(TicketPriority::Medium);
        let labels = serde_json::to_string(&data.labels.clone().unwrap_or_default())
            .unwrap_or_else(|_| "[]".to_string());

        sqlx::query_as!(
            GeneratedTicket,
            r#"INSERT INTO generated_tickets (id, session_id, parent_id, title, description, priority, labels)
               VALUES ($1, $2, $3, $4, $5, $6, $7)
               RETURNING
                   id as "id: Uuid",
                   session_id as "session_id: Uuid",
                   parent_id as "parent_id: Uuid",
                   title,
                   description,
                   priority as "priority: TicketPriority",
                   labels as "labels: serde_json::Value",
                   status as "status: TicketStatus",
                   external_id,
                   external_url,
                   created_at as "created_at: DateTime<Utc>""#,
            id,
            data.session_id,
            data.parent_id,
            data.title,
            data.description,
            priority,
            labels,
        )
        .fetch_one(pool)
        .await
    }

    pub async fn find_by_session_id(
        pool: &SqlitePool,
        session_id: Uuid,
    ) -> Result<Vec<Self>, sqlx::Error> {
        sqlx::query_as!(
            GeneratedTicket,
            r#"SELECT
                   id as "id: Uuid",
                   session_id as "session_id: Uuid",
                   parent_id as "parent_id: Uuid",
                   title,
                   description,
                   priority as "priority: TicketPriority",
                   labels as "labels: serde_json::Value",
                   status as "status: TicketStatus",
                   external_id,
                   external_url,
                   created_at as "created_at: DateTime<Utc>"
               FROM generated_tickets
               WHERE session_id = $1
               ORDER BY created_at ASC"#,
            session_id
        )
        .fetch_all(pool)
        .await
    }

    pub async fn update(
        pool: &SqlitePool,
        id: Uuid,
        data: &UpdateGeneratedTicket,
    ) -> Result<Self, sqlx::Error> {
        let current = sqlx::query_as!(
            GeneratedTicket,
            r#"SELECT
                   id as "id: Uuid",
                   session_id as "session_id: Uuid",
                   parent_id as "parent_id: Uuid",
                   title,
                   description,
                   priority as "priority: TicketPriority",
                   labels as "labels: serde_json::Value",
                   status as "status: TicketStatus",
                   external_id,
                   external_url,
                   created_at as "created_at: DateTime<Utc>"
               FROM generated_tickets
               WHERE id = $1"#,
            id
        )
        .fetch_one(pool)
        .await?;

        let title = data.title.as_ref().unwrap_or(&current.title);
        let description = data.description.as_ref().unwrap_or(&current.description);
        let priority = data.priority.unwrap_or(current.priority);
        let labels = data
            .labels
            .as_ref()
            .map(|l| serde_json::to_string(l).unwrap_or_else(|_| "[]".to_string()))
            .unwrap_or_else(|| serde_json::to_string(&current.labels).unwrap_or_else(|_| "[]".to_string()));
        let status = data.status.unwrap_or(current.status);
        let external_id = data.external_id.as_ref().or(current.external_id.as_ref());
        let external_url = data.external_url.as_ref().or(current.external_url.as_ref());

        sqlx::query_as!(
            GeneratedTicket,
            r#"UPDATE generated_tickets
               SET title = $2, description = $3, priority = $4, labels = $5,
                   status = $6, external_id = $7, external_url = $8
               WHERE id = $1
               RETURNING
                   id as "id: Uuid",
                   session_id as "session_id: Uuid",
                   parent_id as "parent_id: Uuid",
                   title,
                   description,
                   priority as "priority: TicketPriority",
                   labels as "labels: serde_json::Value",
                   status as "status: TicketStatus",
                   external_id,
                   external_url,
                   created_at as "created_at: DateTime<Utc>""#,
            id,
            title,
            description,
            priority,
            labels,
            status,
            external_id,
            external_url,
        )
        .fetch_one(pool)
        .await
    }

    pub async fn delete(pool: &SqlitePool, id: Uuid) -> Result<(), sqlx::Error> {
        sqlx::query!("DELETE FROM generated_tickets WHERE id = $1", id)
            .execute(pool)
            .await?;
        Ok(())
    }
}
```

**Step 2: Export model from mod.rs**

Add to `crates/db/src/models/mod.rs`:

```rust
pub mod generated_ticket;
pub use generated_ticket::*;
```

**Step 3: Run cargo check**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && cargo check -p db`
Expected: Compiles without errors

**Step 4: Commit**

```bash
git add crates/db/src/models/generated_ticket.rs crates/db/src/models/mod.rs
git commit -m "feat(db): add GeneratedTicket model"
```

---

### Task 5: Create Integration Model

**Files:**
- Create: `crates/db/src/models/integration.rs`
- Modify: `crates/db/src/models/mod.rs`

**Step 1: Write the model**

Create `crates/db/src/models/integration.rs`:

```rust
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};
use ts_rs::TS;
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, sqlx::Type)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum IntegrationProvider {
    Jira,
    Linear,
}

#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct Integration {
    pub id: Uuid,
    pub provider: IntegrationProvider,
    pub project_key: String,
    #[serde(skip_serializing)]
    pub credentials: String,
    #[sqlx(json)]
    pub field_mappings: serde_json::Value,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct CreateIntegration {
    pub provider: IntegrationProvider,
    pub project_key: String,
    pub credentials: String,
    pub field_mappings: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct IntegrationPublic {
    pub id: Uuid,
    pub provider: IntegrationProvider,
    pub project_key: String,
    pub created_at: DateTime<Utc>,
}

impl From<Integration> for IntegrationPublic {
    fn from(i: Integration) -> Self {
        Self {
            id: i.id,
            provider: i.provider,
            project_key: i.project_key,
            created_at: i.created_at,
        }
    }
}

impl Integration {
    pub async fn create(
        pool: &SqlitePool,
        id: Uuid,
        data: &CreateIntegration,
    ) -> Result<Self, sqlx::Error> {
        let field_mappings = serde_json::to_string(
            &data.field_mappings.clone().unwrap_or(serde_json::json!({})),
        )
        .unwrap_or_else(|_| "{}".to_string());

        sqlx::query_as!(
            Integration,
            r#"INSERT INTO integrations (id, provider, project_key, credentials, field_mappings)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING
                   id as "id: Uuid",
                   provider as "provider: IntegrationProvider",
                   project_key,
                   credentials,
                   field_mappings as "field_mappings: serde_json::Value",
                   created_at as "created_at: DateTime<Utc>""#,
            id,
            data.provider,
            data.project_key,
            data.credentials,
            field_mappings,
        )
        .fetch_one(pool)
        .await
    }

    pub async fn find_by_provider(
        pool: &SqlitePool,
        provider: IntegrationProvider,
    ) -> Result<Vec<Self>, sqlx::Error> {
        sqlx::query_as!(
            Integration,
            r#"SELECT
                   id as "id: Uuid",
                   provider as "provider: IntegrationProvider",
                   project_key,
                   credentials,
                   field_mappings as "field_mappings: serde_json::Value",
                   created_at as "created_at: DateTime<Utc>"
               FROM integrations
               WHERE provider = $1
               ORDER BY created_at DESC"#,
            provider
        )
        .fetch_all(pool)
        .await
    }

    pub async fn find_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<Self>, sqlx::Error> {
        sqlx::query_as!(
            Integration,
            r#"SELECT
                   id as "id: Uuid",
                   provider as "provider: IntegrationProvider",
                   project_key,
                   credentials,
                   field_mappings as "field_mappings: serde_json::Value",
                   created_at as "created_at: DateTime<Utc>"
               FROM integrations
               WHERE id = $1"#,
            id
        )
        .fetch_optional(pool)
        .await
    }

    pub async fn delete(pool: &SqlitePool, id: Uuid) -> Result<(), sqlx::Error> {
        sqlx::query!("DELETE FROM integrations WHERE id = $1", id)
            .execute(pool)
            .await?;
        Ok(())
    }
}
```

**Step 2: Export model from mod.rs**

Add to `crates/db/src/models/mod.rs`:

```rust
pub mod integration;
pub use integration::*;
```

**Step 3: Run cargo check**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && cargo check -p db`
Expected: Compiles without errors

**Step 4: Commit**

```bash
git add crates/db/src/models/integration.rs crates/db/src/models/mod.rs
git commit -m "feat(db): add Integration model"
```

---

### Task 6: Update Type Generation

**Files:**
- Modify: `crates/server/src/bin/generate_types.rs`

**Step 1: Add new types to generator**

Add the following type declarations to the `generate_types_content()` function in `crates/server/src/bin/generate_types.rs`:

```rust
// Add these to the decls vec:
db::models::analysis_session::AnalysisSession::decl(),
db::models::analysis_session::CreateAnalysisSession::decl(),
db::models::analysis_session::UpdateAnalysisSession::decl(),
db::models::analysis_session::EntryType::decl(),
db::models::analysis_session::SessionStatus::decl(),
db::models::session_message::SessionMessage::decl(),
db::models::session_message::CreateSessionMessage::decl(),
db::models::session_message::MessageRole::decl(),
db::models::session_message::MessagePhase::decl(),
db::models::generated_ticket::GeneratedTicket::decl(),
db::models::generated_ticket::CreateGeneratedTicket::decl(),
db::models::generated_ticket::UpdateGeneratedTicket::decl(),
db::models::generated_ticket::TicketPriority::decl(),
db::models::generated_ticket::TicketStatus::decl(),
db::models::integration::Integration::decl(),
db::models::integration::CreateIntegration::decl(),
db::models::integration::IntegrationPublic::decl(),
db::models::integration::IntegrationProvider::decl(),
```

**Step 2: Generate types**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && pnpm run generate-types`
Expected: `shared/types.ts` updated with new types

**Step 3: Verify types were generated**

Run: `grep -c "AnalysisSession" shared/types.ts`
Expected: Number > 0

**Step 4: Commit**

```bash
git add crates/server/src/bin/generate_types.rs shared/types.ts
git commit -m "feat: generate TypeScript types for PM tool models"
```

---

### Task 7: Prepare SQLx Offline

**Files:**
- Update: `.sqlx/` directory

**Step 1: Run prepare-db**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && pnpm run prepare-db`
Expected: SQLx offline files updated

**Step 2: Verify offline files exist**

Run: `ls .sqlx/ | head -5`
Expected: JSON files for queries

**Step 3: Commit**

```bash
git add .sqlx/
git commit -m "chore: update SQLx offline files for PM tool"
```

---

## Phase 2: API Endpoints

### Task 8: Create Analysis Sessions Routes

**Files:**
- Create: `crates/server/src/routes/analysis_sessions.rs`
- Modify: `crates/server/src/routes/mod.rs`

**Step 1: Write the routes**

Create `crates/server/src/routes/analysis_sessions.rs`:

```rust
use axum::{
    extract::{Path, State},
    routing::{get, post},
    Json, Router,
};
use db::models::{
    AnalysisSession, CreateAnalysisSession, CreateSessionMessage, GeneratedTicket,
    SessionMessage, UpdateAnalysisSession,
};
use uuid::Uuid;

use crate::{
    error::ApiError,
    response::{ApiResponse, ResponseJson},
    DeploymentImpl,
};

pub async fn list_sessions(
    State(deployment): State<DeploymentImpl>,
) -> Result<ResponseJson<ApiResponse<Vec<AnalysisSession>>>, ApiError> {
    let sessions = AnalysisSession::find_all(&deployment.db().pool).await?;
    Ok(ResponseJson(ApiResponse::success(sessions)))
}

pub async fn get_session(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<AnalysisSession>>, ApiError> {
    let session = AnalysisSession::find_by_id(&deployment.db().pool, session_id)
        .await?
        .ok_or_else(|| ApiError::NotFound("Session not found".to_string()))?;
    Ok(ResponseJson(ApiResponse::success(session)))
}

pub async fn create_session(
    State(deployment): State<DeploymentImpl>,
    Json(data): Json<CreateAnalysisSession>,
) -> Result<ResponseJson<ApiResponse<AnalysisSession>>, ApiError> {
    let id = Uuid::new_v4();
    let session = AnalysisSession::create(&deployment.db().pool, id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(session)))
}

pub async fn update_session(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
    Json(data): Json<UpdateAnalysisSession>,
) -> Result<ResponseJson<ApiResponse<AnalysisSession>>, ApiError> {
    let session = AnalysisSession::update(&deployment.db().pool, session_id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(session)))
}

pub async fn delete_session(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<()>>, ApiError> {
    AnalysisSession::delete(&deployment.db().pool, session_id).await?;
    Ok(ResponseJson(ApiResponse::success(())))
}

pub async fn get_session_messages(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<Vec<SessionMessage>>>, ApiError> {
    let messages = SessionMessage::find_by_session_id(&deployment.db().pool, session_id).await?;
    Ok(ResponseJson(ApiResponse::success(messages)))
}

pub async fn create_session_message(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
    Json(mut data): Json<CreateSessionMessage>,
) -> Result<ResponseJson<ApiResponse<SessionMessage>>, ApiError> {
    data.session_id = session_id;
    let id = Uuid::new_v4();
    let message = SessionMessage::create(&deployment.db().pool, id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(message)))
}

pub async fn get_session_tickets(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<Vec<GeneratedTicket>>>, ApiError> {
    let tickets = GeneratedTicket::find_by_session_id(&deployment.db().pool, session_id).await?;
    Ok(ResponseJson(ApiResponse::success(tickets)))
}

pub fn router() -> Router<DeploymentImpl> {
    Router::new()
        .route("/", get(list_sessions).post(create_session))
        .route(
            "/:session_id",
            get(get_session).put(update_session).delete(delete_session),
        )
        .route("/:session_id/messages", get(get_session_messages).post(create_session_message))
        .route("/:session_id/tickets", get(get_session_tickets))
}
```

**Step 2: Add NotFound error variant**

Add to `crates/server/src/error.rs` if not present:

```rust
#[error("Not found: {0}")]
NotFound(String),
```

And in the `IntoResponse` impl:

```rust
ApiError::NotFound(_) => (StatusCode::NOT_FOUND, "NotFound"),
```

**Step 3: Register routes in mod.rs**

Add to `crates/server/src/routes/mod.rs`:

```rust
pub mod analysis_sessions;

// In router function:
.merge(analysis_sessions::router().with_state(deployment.clone()))
    .route_prefix("/analysis-sessions")
```

Actually, looking at the existing pattern, update the router in `mod.rs`:

```rust
.nest("/analysis-sessions", analysis_sessions::router())
```

**Step 4: Run cargo check**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && cargo check -p server`
Expected: Compiles without errors

**Step 5: Commit**

```bash
git add crates/server/src/routes/analysis_sessions.rs crates/server/src/routes/mod.rs crates/server/src/error.rs
git commit -m "feat(api): add analysis sessions endpoints"
```

---

### Task 9: Create Generated Tickets Routes

**Files:**
- Create: `crates/server/src/routes/generated_tickets.rs`
- Modify: `crates/server/src/routes/mod.rs`

**Step 1: Write the routes**

Create `crates/server/src/routes/generated_tickets.rs`:

```rust
use axum::{
    extract::{Path, State},
    routing::{get, post},
    Json, Router,
};
use db::models::{CreateGeneratedTicket, GeneratedTicket, UpdateGeneratedTicket};
use uuid::Uuid;

use crate::{
    error::ApiError,
    response::{ApiResponse, ResponseJson},
    DeploymentImpl,
};

pub async fn create_ticket(
    State(deployment): State<DeploymentImpl>,
    Json(data): Json<CreateGeneratedTicket>,
) -> Result<ResponseJson<ApiResponse<GeneratedTicket>>, ApiError> {
    let id = Uuid::new_v4();
    let ticket = GeneratedTicket::create(&deployment.db().pool, id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(ticket)))
}

pub async fn update_ticket(
    State(deployment): State<DeploymentImpl>,
    Path(ticket_id): Path<Uuid>,
    Json(data): Json<UpdateGeneratedTicket>,
) -> Result<ResponseJson<ApiResponse<GeneratedTicket>>, ApiError> {
    let ticket = GeneratedTicket::update(&deployment.db().pool, ticket_id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(ticket)))
}

pub async fn delete_ticket(
    State(deployment): State<DeploymentImpl>,
    Path(ticket_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<()>>, ApiError> {
    GeneratedTicket::delete(&deployment.db().pool, ticket_id).await?;
    Ok(ResponseJson(ApiResponse::success(())))
}

pub fn router() -> Router<DeploymentImpl> {
    Router::new()
        .route("/", post(create_ticket))
        .route("/:ticket_id", get(update_ticket).put(update_ticket).delete(delete_ticket))
}
```

**Step 2: Register routes in mod.rs**

Add to `crates/server/src/routes/mod.rs`:

```rust
pub mod generated_tickets;

// In router function:
.nest("/tickets", generated_tickets::router())
```

**Step 3: Run cargo check**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && cargo check -p server`
Expected: Compiles without errors

**Step 4: Commit**

```bash
git add crates/server/src/routes/generated_tickets.rs crates/server/src/routes/mod.rs
git commit -m "feat(api): add generated tickets endpoints"
```

---

### Task 10: Create Integrations Routes

**Files:**
- Create: `crates/server/src/routes/integrations.rs`
- Modify: `crates/server/src/routes/mod.rs`

**Step 1: Write the routes**

Create `crates/server/src/routes/integrations.rs`:

```rust
use axum::{
    extract::{Path, Query, State},
    routing::{get, post},
    Json, Router,
};
use db::models::{CreateIntegration, Integration, IntegrationProvider, IntegrationPublic};
use serde::Deserialize;
use uuid::Uuid;

use crate::{
    error::ApiError,
    response::{ApiResponse, ResponseJson},
    DeploymentImpl,
};

#[derive(Debug, Deserialize)]
pub struct IntegrationQuery {
    pub provider: Option<IntegrationProvider>,
}

pub async fn list_integrations(
    State(deployment): State<DeploymentImpl>,
    Query(query): Query<IntegrationQuery>,
) -> Result<ResponseJson<ApiResponse<Vec<IntegrationPublic>>>, ApiError> {
    let integrations = if let Some(provider) = query.provider {
        Integration::find_by_provider(&deployment.db().pool, provider).await?
    } else {
        // Get all - need to implement find_all or use both providers
        let mut all = Integration::find_by_provider(&deployment.db().pool, IntegrationProvider::Jira).await?;
        all.extend(Integration::find_by_provider(&deployment.db().pool, IntegrationProvider::Linear).await?);
        all
    };

    let public: Vec<IntegrationPublic> = integrations.into_iter().map(Into::into).collect();
    Ok(ResponseJson(ApiResponse::success(public)))
}

pub async fn create_integration(
    State(deployment): State<DeploymentImpl>,
    Json(data): Json<CreateIntegration>,
) -> Result<ResponseJson<ApiResponse<IntegrationPublic>>, ApiError> {
    let id = Uuid::new_v4();
    let integration = Integration::create(&deployment.db().pool, id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(integration.into())))
}

pub async fn delete_integration(
    State(deployment): State<DeploymentImpl>,
    Path(integration_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<()>>, ApiError> {
    Integration::delete(&deployment.db().pool, integration_id).await?;
    Ok(ResponseJson(ApiResponse::success(())))
}

pub fn router() -> Router<DeploymentImpl> {
    Router::new()
        .route("/", get(list_integrations).post(create_integration))
        .route("/:integration_id", delete(delete_integration))
}
```

**Step 2: Register routes in mod.rs**

Add to `crates/server/src/routes/mod.rs`:

```rust
pub mod integrations;

// In router function:
.nest("/integrations", integrations::router())
```

**Step 3: Run cargo check**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms && cargo check -p server`
Expected: Compiles without errors

**Step 4: Commit**

```bash
git add crates/server/src/routes/integrations.rs crates/server/src/routes/mod.rs
git commit -m "feat(api): add integrations endpoints"
```

---

## Phase 3: Frontend Foundation

### Task 11: Create Analysis API Client

**Files:**
- Modify: `frontend/src/lib/api.ts`

**Step 1: Add analysis API functions**

Add to `frontend/src/lib/api.ts`:

```typescript
import type {
  AnalysisSession,
  CreateAnalysisSession,
  UpdateAnalysisSession,
  SessionMessage,
  CreateSessionMessage,
  GeneratedTicket,
  CreateGeneratedTicket,
  UpdateGeneratedTicket,
  IntegrationPublic,
  CreateIntegration,
  IntegrationProvider,
} from 'shared/types';

export const analysisApi = {
  // Sessions
  listSessions: async (): Promise<AnalysisSession[]> => {
    const response = await makeRequest('/api/analysis-sessions');
    return handleApiResponse<AnalysisSession[]>(response);
  },

  getSession: async (sessionId: string): Promise<AnalysisSession> => {
    const response = await makeRequest(`/api/analysis-sessions/${sessionId}`);
    return handleApiResponse<AnalysisSession>(response);
  },

  createSession: async (data: CreateAnalysisSession): Promise<AnalysisSession> => {
    const response = await makeRequest('/api/analysis-sessions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return handleApiResponse<AnalysisSession>(response);
  },

  updateSession: async (sessionId: string, data: UpdateAnalysisSession): Promise<AnalysisSession> => {
    const response = await makeRequest(`/api/analysis-sessions/${sessionId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return handleApiResponse<AnalysisSession>(response);
  },

  deleteSession: async (sessionId: string): Promise<void> => {
    const response = await makeRequest(`/api/analysis-sessions/${sessionId}`, {
      method: 'DELETE',
    });
    await handleApiResponse<void>(response);
  },

  // Messages
  getMessages: async (sessionId: string): Promise<SessionMessage[]> => {
    const response = await makeRequest(`/api/analysis-sessions/${sessionId}/messages`);
    return handleApiResponse<SessionMessage[]>(response);
  },

  createMessage: async (sessionId: string, data: Omit<CreateSessionMessage, 'session_id'>): Promise<SessionMessage> => {
    const response = await makeRequest(`/api/analysis-sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return handleApiResponse<SessionMessage>(response);
  },

  // Tickets
  getTickets: async (sessionId: string): Promise<GeneratedTicket[]> => {
    const response = await makeRequest(`/api/analysis-sessions/${sessionId}/tickets`);
    return handleApiResponse<GeneratedTicket[]>(response);
  },
};

export const ticketsApi = {
  create: async (data: CreateGeneratedTicket): Promise<GeneratedTicket> => {
    const response = await makeRequest('/api/tickets', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return handleApiResponse<GeneratedTicket>(response);
  },

  update: async (ticketId: string, data: UpdateGeneratedTicket): Promise<GeneratedTicket> => {
    const response = await makeRequest(`/api/tickets/${ticketId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return handleApiResponse<GeneratedTicket>(response);
  },

  delete: async (ticketId: string): Promise<void> => {
    const response = await makeRequest(`/api/tickets/${ticketId}`, {
      method: 'DELETE',
    });
    await handleApiResponse<void>(response);
  },
};

export const integrationsApi = {
  list: async (provider?: IntegrationProvider): Promise<IntegrationPublic[]> => {
    const params = provider ? `?provider=${provider}` : '';
    const response = await makeRequest(`/api/integrations${params}`);
    return handleApiResponse<IntegrationPublic[]>(response);
  },

  create: async (data: CreateIntegration): Promise<IntegrationPublic> => {
    const response = await makeRequest('/api/integrations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return handleApiResponse<IntegrationPublic>(response);
  },

  delete: async (integrationId: string): Promise<void> => {
    const response = await makeRequest(`/api/integrations/${integrationId}`, {
      method: 'DELETE',
    });
    await handleApiResponse<void>(response);
  },
};
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms/frontend && pnpm run check`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/lib/api.ts
git commit -m "feat(frontend): add analysis, tickets, and integrations API clients"
```

---

### Task 12: Create Analysis Context

**Files:**
- Create: `frontend/src/contexts/AnalysisContext.tsx`

**Step 1: Write the context**

Create `frontend/src/contexts/AnalysisContext.tsx`:

```typescript
import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type {
  AnalysisSession,
  SessionMessage,
  GeneratedTicket,
  CreateAnalysisSession,
  CreateSessionMessage,
  MessagePhase,
} from 'shared/types';
import { analysisApi, ticketsApi } from '@/lib/api';

interface AnalysisContextType {
  // Session state
  currentSession: AnalysisSession | null;
  sessions: AnalysisSession[];
  messages: SessionMessage[];
  tickets: GeneratedTicket[];
  isLoading: boolean;
  error: string | null;

  // Session actions
  loadSessions: () => Promise<void>;
  createSession: (data: CreateAnalysisSession) => Promise<AnalysisSession>;
  loadSession: (sessionId: string) => Promise<void>;
  clearSession: () => void;

  // Message actions
  sendMessage: (content: string, phase: MessagePhase) => Promise<SessionMessage>;

  // Ticket actions
  loadTickets: () => Promise<void>;
  updateTicket: (ticketId: string, data: Partial<GeneratedTicket>) => Promise<void>;
  deleteTicket: (ticketId: string) => Promise<void>;
}

const AnalysisContext = createContext<AnalysisContextType | undefined>(undefined);

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [currentSession, setCurrentSession] = useState<AnalysisSession | null>(null);
  const [sessions, setSessions] = useState<AnalysisSession[]>([]);
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [tickets, setTickets] = useState<GeneratedTicket[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await analysisApi.listSessions();
      setSessions(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load sessions');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createSession = useCallback(async (data: CreateAnalysisSession) => {
    setIsLoading(true);
    setError(null);
    try {
      const session = await analysisApi.createSession(data);
      setSessions((prev) => [session, ...prev]);
      setCurrentSession(session);
      setMessages([]);
      setTickets([]);
      return session;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create session');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadSession = useCallback(async (sessionId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const [session, msgs, tix] = await Promise.all([
        analysisApi.getSession(sessionId),
        analysisApi.getMessages(sessionId),
        analysisApi.getTickets(sessionId),
      ]);
      setCurrentSession(session);
      setMessages(msgs);
      setTickets(tix);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load session');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearSession = useCallback(() => {
    setCurrentSession(null);
    setMessages([]);
    setTickets([]);
  }, []);

  const sendMessage = useCallback(
    async (content: string, phase: MessagePhase) => {
      if (!currentSession) throw new Error('No active session');

      const message = await analysisApi.createMessage(currentSession.id, {
        role: 'user',
        content,
        phase,
      });
      setMessages((prev) => [...prev, message]);
      return message;
    },
    [currentSession]
  );

  const loadTickets = useCallback(async () => {
    if (!currentSession) return;
    const data = await analysisApi.getTickets(currentSession.id);
    setTickets(data);
  }, [currentSession]);

  const updateTicket = useCallback(async (ticketId: string, data: Partial<GeneratedTicket>) => {
    const updated = await ticketsApi.update(ticketId, data);
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
  }, []);

  const deleteTicket = useCallback(async (ticketId: string) => {
    await ticketsApi.delete(ticketId);
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
  }, []);

  return (
    <AnalysisContext.Provider
      value={{
        currentSession,
        sessions,
        messages,
        tickets,
        isLoading,
        error,
        loadSessions,
        createSession,
        loadSession,
        clearSession,
        sendMessage,
        loadTickets,
        updateTicket,
        deleteTicket,
      }}
    >
      {children}
    </AnalysisContext.Provider>
  );
}

export function useAnalysis() {
  const context = useContext(AnalysisContext);
  if (!context) {
    throw new Error('useAnalysis must be used within AnalysisProvider');
  }
  return context;
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/howdy/Documents/projects/howdy/vibe-kanban-for-pms/frontend && pnpm run check`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/contexts/AnalysisContext.tsx
git commit -m "feat(frontend): add AnalysisContext for session state management"
```

---

## Phase 4: UI Components (Summary - Detailed in Separate Plan)

The remaining tasks cover frontend UI components. Due to plan length, these are summarized:

### Task 13-15: Entry Point Components
- `frontend/src/components/analysis/EntryPointSelector.tsx` - Three entry point cards (Idea, Brief, Codebase)
- `frontend/src/components/analysis/IdeaInput.tsx` - Text input for rough ideas
- `frontend/src/components/analysis/BriefInput.tsx` - Paste/upload for briefs

### Task 16-18: Guided Flow Components
- `frontend/src/components/analysis/GuidedQuestions.tsx` - Question flow with progress
- `frontend/src/components/analysis/QuestionCard.tsx` - Individual question display
- `frontend/src/components/analysis/AnswerInput.tsx` - Answer input (text/multiple choice)

### Task 19-21: Analysis Output Components
- `frontend/src/components/analysis/AnalysisOutput.tsx` - Full analysis display
- `frontend/src/components/analysis/UserStoriesSection.tsx` - User stories list
- `frontend/src/components/analysis/AcceptanceCriteriaSection.tsx` - Criteria display

### Task 22-24: Ticket Components
- `frontend/src/components/tickets/TicketPreview.tsx` - Ticket preview/edit
- `frontend/src/components/tickets/TicketList.tsx` - Draggable ticket list
- `frontend/src/components/tickets/TicketEditor.tsx` - Inline ticket editor

### Task 25-27: Integration Components
- `frontend/src/components/integrations/IntegrationSelector.tsx` - Jira/Linear picker
- `frontend/src/components/integrations/JiraConfig.tsx` - Jira auth flow
- `frontend/src/components/integrations/LinearConfig.tsx` - Linear auth flow

### Task 28-30: Pages & Routes
- `frontend/src/pages/Analyze.tsx` - Main analysis page
- `frontend/src/pages/AnalyzeSession.tsx` - Session detail page
- Update `frontend/src/App.tsx` - Add routes

### Task 31-33: Export Features
- `frontend/src/lib/export.ts` - Export utilities (Markdown, PDF)
- `frontend/src/components/export/ExportDialog.tsx` - Export options dialog

---

## Phase 5: AI Integration (Summary)

### Task 34-36: Analysis Service
- `crates/services/src/services/analysis.rs` - Analysis orchestration service
- Guided question prompts
- Analysis generation prompts
- Ticket generation prompts

### Task 37-38: Jira Integration
- `crates/integrations/src/jira.rs` - Jira REST API client
- OAuth flow, ticket creation, field mapping

### Task 39-40: Linear Integration
- Linear MCP integration (already available)
- Ticket creation via MCP tools

---

## Verification Checklist

After completing all tasks:

1. [ ] `pnpm run dev` starts without errors
2. [ ] `cargo test --workspace` passes
3. [ ] `pnpm run check` passes (frontend types)
4. [ ] Can create new analysis session via UI
5. [ ] Can complete guided questions flow
6. [ ] Can view analysis output
7. [ ] Can preview generated tickets
8. [ ] Can export to Markdown
9. [ ] Can connect Jira integration
10. [ ] Can connect Linear integration
11. [ ] Can push tickets to Jira
12. [ ] Can push tickets to Linear
