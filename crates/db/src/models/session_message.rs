use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool, Type};
use ts_rs::TS;
use uuid::Uuid;

/// The role of the message sender
#[derive(Debug, Clone, Type, Serialize, Deserialize, PartialEq, TS, Default)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum MessageRole {
    #[default]
    User,
    Assistant,
    System,
}

/// The phase of the conversation when the message was sent
#[derive(Debug, Clone, Type, Serialize, Deserialize, PartialEq, TS, Default)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum MessagePhase {
    #[default]
    Guided,
    Freeform,
    Tickets,
}

/// Represents a message in an analysis session conversation
#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct SessionMessage {
    pub id: Uuid,
    pub session_id: Uuid,
    pub role: MessageRole,
    pub content: String,
    pub phase: MessagePhase,
    #[ts(type = "Date")]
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
        data: &CreateSessionMessage,
    ) -> Result<Self, sqlx::Error> {
        let id = Uuid::new_v4();
        sqlx::query_as!(
            SessionMessage,
            r#"INSERT INTO session_messages (id, session_id, role, content, phase)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING id AS "id!: Uuid",
                         session_id AS "session_id!: Uuid",
                         role AS "role!: MessageRole",
                         content,
                         phase AS "phase!: MessagePhase",
                         created_at AS "created_at!: DateTime<Utc>""#,
            id,
            data.session_id,
            data.role,
            data.content,
            data.phase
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
            r#"SELECT id AS "id!: Uuid",
                      session_id AS "session_id!: Uuid",
                      role AS "role!: MessageRole",
                      content,
                      phase AS "phase!: MessagePhase",
                      created_at AS "created_at!: DateTime<Utc>"
               FROM session_messages
               WHERE session_id = $1
               ORDER BY created_at ASC"#,
            session_id
        )
        .fetch_all(pool)
        .await
    }
}
