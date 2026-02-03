use axum::{
    extract::{Path, Query, State},
    response::Json as ResponseJson,
    routing::{delete, get, post},
    Json, Router,
};
use db::models::integration::{CreateIntegration, Integration, IntegrationProvider, IntegrationPublic};
use deployment::Deployment;
use serde::Deserialize;
use utils::response::ApiResponse;
use uuid::Uuid;

use crate::{error::ApiError, DeploymentImpl};

#[derive(Debug, Deserialize)]
pub struct IntegrationQuery {
    pub provider: Option<IntegrationProvider>,
}

/// List all integrations (with optional provider filter)
pub async fn list_integrations(
    State(deployment): State<DeploymentImpl>,
    Query(query): Query<IntegrationQuery>,
) -> Result<ResponseJson<ApiResponse<Vec<IntegrationPublic>>>, ApiError> {
    let integrations = if let Some(ref provider) = query.provider {
        // Get integration for specific provider
        match Integration::find_by_provider(&deployment.db().pool, provider).await? {
            Some(integration) => vec![integration],
            None => vec![],
        }
    } else {
        // Get all integrations
        Integration::find_all(&deployment.db().pool).await?
    };

    let public: Vec<IntegrationPublic> = integrations.into_iter().map(|i| i.to_public()).collect();
    Ok(ResponseJson(ApiResponse::success(public)))
}

/// Create a new integration
pub async fn create_integration(
    State(deployment): State<DeploymentImpl>,
    Json(data): Json<CreateIntegration>,
) -> Result<ResponseJson<ApiResponse<IntegrationPublic>>, ApiError> {
    let integration = Integration::create(&deployment.db().pool, &data).await?;
    Ok(ResponseJson(ApiResponse::success(integration.to_public())))
}

/// Get a single integration by ID
pub async fn get_integration(
    State(deployment): State<DeploymentImpl>,
    Path(integration_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<IntegrationPublic>>, ApiError> {
    let integration = Integration::find_by_id(&deployment.db().pool, integration_id)
        .await?
        .ok_or_else(|| ApiError::BadRequest("Integration not found".to_string()))?;
    Ok(ResponseJson(ApiResponse::success(integration.to_public())))
}

/// Delete an integration
pub async fn delete_integration(
    State(deployment): State<DeploymentImpl>,
    Path(integration_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<()>>, ApiError> {
    Integration::delete(&deployment.db().pool, integration_id).await?;
    Ok(ResponseJson(ApiResponse::success(())))
}

pub fn router(_deployment: &DeploymentImpl) -> Router<DeploymentImpl> {
    Router::new()
        .route("/integrations", get(list_integrations).post(create_integration))
        .route(
            "/integrations/{integration_id}",
            get(get_integration).delete(delete_integration),
        )
}
