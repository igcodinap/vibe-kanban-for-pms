use axum::{
    extract::{Path, State},
    response::Json as ResponseJson,
    routing::{delete, get, post, put},
    Json, Router,
};
use db::models::generated_ticket::{CreateGeneratedTicket, GeneratedTicket, UpdateGeneratedTicket};
use deployment::Deployment;
use utils::response::ApiResponse;
use uuid::Uuid;

use crate::{error::ApiError, DeploymentImpl};

/// Create a new generated ticket
pub async fn create_ticket(
    State(deployment): State<DeploymentImpl>,
    Json(data): Json<CreateGeneratedTicket>,
) -> Result<ResponseJson<ApiResponse<GeneratedTicket>>, ApiError> {
    let ticket = GeneratedTicket::create(&deployment.db().pool, &data).await?;
    Ok(ResponseJson(ApiResponse::success(ticket)))
}

/// Get a single ticket by ID
pub async fn get_ticket(
    State(deployment): State<DeploymentImpl>,
    Path(ticket_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<GeneratedTicket>>, ApiError> {
    let ticket = GeneratedTicket::find_by_id(&deployment.db().pool, ticket_id)
        .await?
        .ok_or_else(|| ApiError::BadRequest("Ticket not found".to_string()))?;
    Ok(ResponseJson(ApiResponse::success(ticket)))
}

/// Update an existing ticket
pub async fn update_ticket(
    State(deployment): State<DeploymentImpl>,
    Path(ticket_id): Path<Uuid>,
    Json(data): Json<UpdateGeneratedTicket>,
) -> Result<ResponseJson<ApiResponse<GeneratedTicket>>, ApiError> {
    let ticket = GeneratedTicket::update(&deployment.db().pool, ticket_id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(ticket)))
}

/// Delete a ticket
pub async fn delete_ticket(
    State(deployment): State<DeploymentImpl>,
    Path(ticket_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<()>>, ApiError> {
    GeneratedTicket::delete(&deployment.db().pool, ticket_id).await?;
    Ok(ResponseJson(ApiResponse::success(())))
}

pub fn router(_deployment: &DeploymentImpl) -> Router<DeploymentImpl> {
    Router::new()
        .route("/generated-tickets", post(create_ticket))
        .route(
            "/generated-tickets/{ticket_id}",
            get(get_ticket).put(update_ticket).delete(delete_ticket),
        )
}
