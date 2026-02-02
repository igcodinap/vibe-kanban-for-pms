use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool, Type};
use ts_rs::TS;
use uuid::Uuid;

/// The type of entry that initiated the analysis session
#[derive(Debug, Clone, Type, Serialize, Deserialize, PartialEq, TS, Default)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum EntryType {
    #[default]
    Idea,
    Brief,
    Codebase,
}

/// The current status of the analysis session
#[derive(Debug, Clone, Type, Serialize, Deserialize, PartialEq, TS, Default)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum SessionStatus {
    #[default]
    InProgress,
    Complete,
    Archived,
}

/// Represents an analysis session for breaking down ideas, briefs, or codebases into tickets
#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct AnalysisSession {
    pub id: Uuid,
    pub title: String,
    pub entry_type: EntryType,
    pub initial_input: Option<String>,
    pub repo_path: Option<String>,
    pub status: SessionStatus,
    #[ts(type = "Date")]
    pub created_at: DateTime<Utc>,
    #[ts(type = "Date")]
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct CreateAnalysisSession {
    pub title: String,
    pub entry_type: EntryType,
    pub initial_input: Option<String>,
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
        data: &CreateAnalysisSession,
    ) -> Result<Self, sqlx::Error> {
        let id = Uuid::new_v4();
        sqlx::query_as!(
            AnalysisSession,
            r#"INSERT INTO analysis_sessions (id, title, entry_type, initial_input, repo_path, status)
               VALUES ($1, $2, $3, $4, $5, $6)
               RETURNING id AS "id!: Uuid",
                         title,
                         entry_type AS "entry_type!: EntryType",
                         initial_input,
                         repo_path,
                         status AS "status!: SessionStatus",
                         created_at AS "created_at!: DateTime<Utc>",
                         updated_at AS "updated_at!: DateTime<Utc>""#,
            id,
            data.title,
            data.entry_type,
            data.initial_input,
            data.repo_path,
            SessionStatus::InProgress
        )
        .fetch_one(pool)
        .await
    }

    pub async fn find_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<Self>, sqlx::Error> {
        sqlx::query_as!(
            AnalysisSession,
            r#"SELECT id AS "id!: Uuid",
                      title,
                      entry_type AS "entry_type!: EntryType",
                      initial_input,
                      repo_path,
                      status AS "status!: SessionStatus",
                      created_at AS "created_at!: DateTime<Utc>",
                      updated_at AS "updated_at!: DateTime<Utc>"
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
            r#"SELECT id AS "id!: Uuid",
                      title,
                      entry_type AS "entry_type!: EntryType",
                      initial_input,
                      repo_path,
                      status AS "status!: SessionStatus",
                      created_at AS "created_at!: DateTime<Utc>",
                      updated_at AS "updated_at!: DateTime<Utc>"
               FROM analysis_sessions
               ORDER BY created_at DESC"#
        )
        .fetch_all(pool)
        .await
    }

    pub async fn update(
        pool: &SqlitePool,
        id: Uuid,
        data: &UpdateAnalysisSession,
    ) -> Result<Self, sqlx::Error> {
        let existing = Self::find_by_id(pool, id)
            .await?
            .ok_or(sqlx::Error::RowNotFound)?;

        let title = data.title.as_ref().unwrap_or(&existing.title);
        let status = data.status.as_ref().unwrap_or(&existing.status);

        sqlx::query_as!(
            AnalysisSession,
            r#"UPDATE analysis_sessions
               SET title = $2, status = $3, updated_at = datetime('now', 'subsec')
               WHERE id = $1
               RETURNING id AS "id!: Uuid",
                         title,
                         entry_type AS "entry_type!: EntryType",
                         initial_input,
                         repo_path,
                         status AS "status!: SessionStatus",
                         created_at AS "created_at!: DateTime<Utc>",
                         updated_at AS "updated_at!: DateTime<Utc>""#,
            id,
            title,
            status
        )
        .fetch_one(pool)
        .await
    }

    pub async fn delete(pool: &SqlitePool, id: Uuid) -> Result<u64, sqlx::Error> {
        let result = sqlx::query!("DELETE FROM analysis_sessions WHERE id = $1", id)
            .execute(pool)
            .await?;
        Ok(result.rows_affected())
    }
}
