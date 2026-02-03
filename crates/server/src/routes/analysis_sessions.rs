use axum::{
    extract::{Path, State},
    response::Json as ResponseJson,
    routing::{delete, get, post, put},
    Json, Router,
};
use db::models::{
    analysis_session::{AnalysisSession, CreateAnalysisSession, UpdateAnalysisSession},
    generated_ticket::GeneratedTicket,
    session_message::{CreateSessionMessage, SessionMessage},
};
use deployment::Deployment;
use utils::response::ApiResponse;
use uuid::Uuid;

use crate::{error::ApiError, DeploymentImpl};

/// List all analysis sessions
pub async fn list_sessions(
    State(deployment): State<DeploymentImpl>,
) -> Result<ResponseJson<ApiResponse<Vec<AnalysisSession>>>, ApiError> {
    let sessions = AnalysisSession::find_all(&deployment.db().pool).await?;
    Ok(ResponseJson(ApiResponse::success(sessions)))
}

/// Get a single analysis session by ID
pub async fn get_session(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<AnalysisSession>>, ApiError> {
    let session = AnalysisSession::find_by_id(&deployment.db().pool, session_id)
        .await?
        .ok_or_else(|| ApiError::BadRequest("Session not found".to_string()))?;
    Ok(ResponseJson(ApiResponse::success(session)))
}

/// Create a new analysis session
pub async fn create_session(
    State(deployment): State<DeploymentImpl>,
    Json(data): Json<CreateAnalysisSession>,
) -> Result<ResponseJson<ApiResponse<AnalysisSession>>, ApiError> {
    let session = AnalysisSession::create(&deployment.db().pool, &data).await?;
    Ok(ResponseJson(ApiResponse::success(session)))
}

/// Update an existing analysis session
pub async fn update_session(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
    Json(data): Json<UpdateAnalysisSession>,
) -> Result<ResponseJson<ApiResponse<AnalysisSession>>, ApiError> {
    let session = AnalysisSession::update(&deployment.db().pool, session_id, &data).await?;
    Ok(ResponseJson(ApiResponse::success(session)))
}

/// Delete an analysis session
pub async fn delete_session(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<()>>, ApiError> {
    AnalysisSession::delete(&deployment.db().pool, session_id).await?;
    Ok(ResponseJson(ApiResponse::success(())))
}

/// Get all messages for a session
pub async fn get_session_messages(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<Vec<SessionMessage>>>, ApiError> {
    let messages = SessionMessage::find_by_session_id(&deployment.db().pool, session_id).await?;
    Ok(ResponseJson(ApiResponse::success(messages)))
}

/// Create a new message in a session
pub async fn create_session_message(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
    Json(mut data): Json<CreateSessionMessage>,
) -> Result<ResponseJson<ApiResponse<SessionMessage>>, ApiError> {
    // Ensure session_id matches the path
    data.session_id = session_id;
    let message = SessionMessage::create(&deployment.db().pool, &data).await?;
    Ok(ResponseJson(ApiResponse::success(message)))
}

/// Get all tickets for a session
pub async fn get_session_tickets(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
) -> Result<ResponseJson<ApiResponse<Vec<GeneratedTicket>>>, ApiError> {
    let tickets = GeneratedTicket::find_by_session_id(&deployment.db().pool, session_id).await?;
    Ok(ResponseJson(ApiResponse::success(tickets)))
}

pub fn router(_deployment: &DeploymentImpl) -> Router<DeploymentImpl> {
    Router::new()
        .route("/analysis-sessions", get(list_sessions).post(create_session))
        .route(
            "/analysis-sessions/{session_id}",
            get(get_session).put(update_session).delete(delete_session),
        )
        .route(
            "/analysis-sessions/{session_id}/messages",
            get(get_session_messages).post(create_session_message),
        )
        .route(
            "/analysis-sessions/{session_id}/tickets",
            get(get_session_tickets),
        )
}
