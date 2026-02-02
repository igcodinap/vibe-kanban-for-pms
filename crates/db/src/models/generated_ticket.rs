use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool, Type};
use ts_rs::TS;
use uuid::Uuid;

/// Priority level for a generated ticket
#[derive(Debug, Clone, Type, Serialize, Deserialize, PartialEq, TS, Default)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TicketPriority {
    Urgent,
    High,
    #[default]
    Medium,
    Low,
}

/// Status of a generated ticket
#[derive(Debug, Clone, Type, Serialize, Deserialize, PartialEq, TS, Default)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum TicketStatus {
    #[default]
    Draft,
    Pushed,
}

/// Represents a ticket generated from an analysis session
#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct GeneratedTicket {
    pub id: Uuid,
    pub session_id: Uuid,
    pub parent_id: Option<Uuid>,
    pub title: String,
    pub description: String,
    pub priority: TicketPriority,
    /// JSON array of label strings stored as TEXT
    #[ts(as = "Vec<String>")]
    pub labels: sqlx::types::Json<Vec<String>>,
    pub status: TicketStatus,
    pub external_id: Option<String>,
    pub external_url: Option<String>,
    #[ts(type = "Date")]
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

// Note: description in UpdateGeneratedTicket is Option because it's optional to update,
// but the underlying field in GeneratedTicket is required (NOT NULL)

impl GeneratedTicket {
    pub async fn create(
        pool: &SqlitePool,
        data: &CreateGeneratedTicket,
    ) -> Result<Self, sqlx::Error> {
        let id = Uuid::new_v4();
        let priority = data.priority.clone().unwrap_or_default();
        let labels = serde_json::to_string(&data.labels.clone().unwrap_or_default())
            .unwrap_or_else(|_| "[]".to_string());

        sqlx::query_as!(
            GeneratedTicket,
            r#"INSERT INTO generated_tickets (id, session_id, parent_id, title, description, priority, labels, status)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               RETURNING id AS "id!: Uuid",
                         session_id AS "session_id!: Uuid",
                         parent_id AS "parent_id: Uuid",
                         title,
                         description,
                         priority AS "priority!: TicketPriority",
                         labels AS "labels!: sqlx::types::Json<Vec<String>>",
                         status AS "status!: TicketStatus",
                         external_id,
                         external_url,
                         created_at AS "created_at!: DateTime<Utc>""#,
            id,
            data.session_id,
            data.parent_id,
            data.title,
            data.description,
            priority,
            labels,
            TicketStatus::Draft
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
            r#"SELECT id AS "id!: Uuid",
                      session_id AS "session_id!: Uuid",
                      parent_id AS "parent_id: Uuid",
                      title,
                      description,
                      priority AS "priority!: TicketPriority",
                      labels AS "labels!: sqlx::types::Json<Vec<String>>",
                      status AS "status!: TicketStatus",
                      external_id,
                      external_url,
                      created_at AS "created_at!: DateTime<Utc>"
               FROM generated_tickets
               WHERE session_id = $1
               ORDER BY created_at ASC"#,
            session_id
        )
        .fetch_all(pool)
        .await
    }

    pub async fn find_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<Self>, sqlx::Error> {
        sqlx::query_as!(
            GeneratedTicket,
            r#"SELECT id AS "id!: Uuid",
                      session_id AS "session_id!: Uuid",
                      parent_id AS "parent_id: Uuid",
                      title,
                      description,
                      priority AS "priority!: TicketPriority",
                      labels AS "labels!: sqlx::types::Json<Vec<String>>",
                      status AS "status!: TicketStatus",
                      external_id,
                      external_url,
                      created_at AS "created_at!: DateTime<Utc>"
               FROM generated_tickets
               WHERE id = $1"#,
            id
        )
        .fetch_optional(pool)
        .await
    }

    pub async fn update(
        pool: &SqlitePool,
        id: Uuid,
        data: &UpdateGeneratedTicket,
    ) -> Result<Self, sqlx::Error> {
        let existing = Self::find_by_id(pool, id)
            .await?
            .ok_or(sqlx::Error::RowNotFound)?;

        let title = data.title.as_ref().unwrap_or(&existing.title);
        let description = data.description.as_ref().unwrap_or(&existing.description);
        let priority = data.priority.as_ref().unwrap_or(&existing.priority);
        let labels = serde_json::to_string(data.labels.as_ref().unwrap_or(&existing.labels))
            .unwrap_or_else(|_| "[]".to_string());
        let status = data.status.as_ref().unwrap_or(&existing.status);
        let external_id = data.external_id.clone().or(existing.external_id);
        let external_url = data.external_url.clone().or(existing.external_url);

        sqlx::query_as!(
            GeneratedTicket,
            r#"UPDATE generated_tickets
               SET title = $2, description = $3, priority = $4, labels = $5, status = $6, external_id = $7, external_url = $8
               WHERE id = $1
               RETURNING id AS "id!: Uuid",
                         session_id AS "session_id!: Uuid",
                         parent_id AS "parent_id: Uuid",
                         title,
                         description,
                         priority AS "priority!: TicketPriority",
                         labels AS "labels!: sqlx::types::Json<Vec<String>>",
                         status AS "status!: TicketStatus",
                         external_id,
                         external_url,
                         created_at AS "created_at!: DateTime<Utc>""#,
            id,
            title,
            description,
            priority,
            labels,
            status,
            external_id,
            external_url
        )
        .fetch_one(pool)
        .await
    }

    pub async fn delete(pool: &SqlitePool, id: Uuid) -> Result<u64, sqlx::Error> {
        let result = sqlx::query!("DELETE FROM generated_tickets WHERE id = $1", id)
            .execute(pool)
            .await?;
        Ok(result.rows_affected())
    }

    /// Get the labels as a Vec<String>
    pub fn get_labels(&self) -> &Vec<String> {
        &self.labels
    }
}
