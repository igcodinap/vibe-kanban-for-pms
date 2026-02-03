use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::{FromRow, SqlitePool, Type};
use ts_rs::TS;
use uuid::Uuid;

/// Supported integration providers
#[derive(Debug, Clone, Type, Serialize, Deserialize, PartialEq, TS)]
#[sqlx(type_name = "TEXT", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum IntegrationProvider {
    Jira,
    Linear,
}

/// Represents an integration with an external ticket management system
#[derive(Debug, Clone, FromRow, Serialize, Deserialize, TS)]
pub struct Integration {
    pub id: Uuid,
    pub provider: IntegrationProvider,
    pub project_key: String,
    /// Encrypted credentials - never expose in API responses
    #[serde(skip_serializing)]
    #[ts(skip)]
    pub credentials: String,
    /// Field mappings configuration stored as JSON
    #[ts(as = "Value")]
    pub field_mappings: sqlx::types::Json<Value>,
    #[ts(type = "Date")]
    pub created_at: DateTime<Utc>,
}

/// Public representation of an integration (without sensitive credentials)
#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct IntegrationPublic {
    pub id: Uuid,
    pub provider: IntegrationProvider,
    pub project_key: String,
    pub field_mappings: Value,
    #[ts(type = "Date")]
    pub created_at: DateTime<Utc>,
}

impl From<Integration> for IntegrationPublic {
    fn from(integration: Integration) -> Self {
        Self {
            id: integration.id,
            provider: integration.provider,
            project_key: integration.project_key,
            field_mappings: integration.field_mappings.0,
            created_at: integration.created_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
pub struct CreateIntegration {
    pub provider: IntegrationProvider,
    pub project_key: String,
    pub credentials: String,
    pub field_mappings: Option<Value>,
}

impl Integration {
    pub async fn create(
        pool: &SqlitePool,
        data: &CreateIntegration,
    ) -> Result<Self, sqlx::Error> {
        let id = Uuid::new_v4();
        let field_mappings = serde_json::to_string(
            &data.field_mappings.clone().unwrap_or(serde_json::json!({}))
        ).unwrap_or_else(|_| "{}".to_string());

        sqlx::query_as!(
            Integration,
            r#"INSERT INTO integrations (id, provider, project_key, credentials, field_mappings)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING id AS "id!: Uuid",
                         provider AS "provider!: IntegrationProvider",
                         project_key,
                         credentials,
                         field_mappings AS "field_mappings!: sqlx::types::Json<Value>",
                         created_at AS "created_at!: DateTime<Utc>""#,
            id,
            data.provider,
            data.project_key,
            data.credentials,
            field_mappings
        )
        .fetch_one(pool)
        .await
    }

    pub async fn find_by_id(pool: &SqlitePool, id: Uuid) -> Result<Option<Self>, sqlx::Error> {
        sqlx::query_as!(
            Integration,
            r#"SELECT id AS "id!: Uuid",
                      provider AS "provider!: IntegrationProvider",
                      project_key,
                      credentials,
                      field_mappings AS "field_mappings!: sqlx::types::Json<Value>",
                      created_at AS "created_at!: DateTime<Utc>"
               FROM integrations
               WHERE id = $1"#,
            id
        )
        .fetch_optional(pool)
        .await
    }

    pub async fn find_by_provider(
        pool: &SqlitePool,
        provider: &IntegrationProvider,
    ) -> Result<Option<Self>, sqlx::Error> {
        sqlx::query_as!(
            Integration,
            r#"SELECT id AS "id!: Uuid",
                      provider AS "provider!: IntegrationProvider",
                      project_key,
                      credentials,
                      field_mappings AS "field_mappings!: sqlx::types::Json<Value>",
                      created_at AS "created_at!: DateTime<Utc>"
               FROM integrations
               WHERE provider = $1
               LIMIT 1"#,
            provider
        )
        .fetch_optional(pool)
        .await
    }

    pub async fn find_all(pool: &SqlitePool) -> Result<Vec<Self>, sqlx::Error> {
        sqlx::query_as!(
            Integration,
            r#"SELECT id AS "id!: Uuid",
                      provider AS "provider!: IntegrationProvider",
                      project_key,
                      credentials,
                      field_mappings AS "field_mappings!: sqlx::types::Json<Value>",
                      created_at AS "created_at!: DateTime<Utc>"
               FROM integrations
               ORDER BY created_at DESC"#
        )
        .fetch_all(pool)
        .await
    }

    pub async fn delete(pool: &SqlitePool, id: Uuid) -> Result<u64, sqlx::Error> {
        let result = sqlx::query!("DELETE FROM integrations WHERE id = $1", id)
            .execute(pool)
            .await?;
        Ok(result.rows_affected())
    }

    /// Convert to public representation (without credentials)
    pub fn to_public(&self) -> IntegrationPublic {
        IntegrationPublic::from(self.clone())
    }
}
