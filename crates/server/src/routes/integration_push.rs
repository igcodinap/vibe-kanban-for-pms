use axum::{
    extract::State,
    response::Json as ResponseJson,
    routing::post,
    Json, Router,
};
use db::models::{
    generated_ticket::GeneratedTicket,
    integration::{Integration, IntegrationProvider},
};
use deployment::Deployment;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;
use ts_rs::TS;
use utils::response::ApiResponse;
use uuid::Uuid;

use crate::{error::ApiError, DeploymentImpl};

/// Request to push tickets to an integration
#[derive(Debug, Deserialize, TS)]
#[ts(export)]
pub struct PushTicketsRequest {
    /// Integration ID to push to
    pub integration_id: Uuid,
    /// Ticket IDs to push
    pub ticket_ids: Vec<Uuid>,
}

/// Result of pushing a single ticket
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct PushTicketResult {
    pub ticket_id: Uuid,
    pub success: bool,
    pub external_id: Option<String>,
    pub external_url: Option<String>,
    pub error: Option<String>,
}

/// Response from pushing tickets
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct PushTicketsResponse {
    pub results: Vec<PushTicketResult>,
    pub success_count: usize,
    pub error_count: usize,
}

/// Push tickets to an integration (Jira or Linear)
pub async fn push_tickets(
    State(deployment): State<DeploymentImpl>,
    Json(request): Json<PushTicketsRequest>,
) -> Result<ResponseJson<ApiResponse<PushTicketsResponse>>, ApiError> {
    let pool = &deployment.db().pool;

    // Get the integration
    let integration = Integration::find_by_id(pool, request.integration_id)
        .await?
        .ok_or_else(|| ApiError::BadRequest("Integration not found".to_string()))?;

    // Get the tickets
    let mut results = Vec::new();
    let http_client = Client::new();

    for ticket_id in request.ticket_ids {
        let ticket = match GeneratedTicket::find_by_id(pool, ticket_id).await? {
            Some(t) => t,
            None => {
                results.push(PushTicketResult {
                    ticket_id,
                    success: false,
                    external_id: None,
                    external_url: None,
                    error: Some("Ticket not found".to_string()),
                });
                continue;
            }
        };

        // Push to the appropriate integration
        let result = match integration.provider {
            IntegrationProvider::Jira => {
                push_to_jira(&http_client, &integration, &ticket).await
            }
            IntegrationProvider::Linear => {
                push_to_linear(&http_client, &integration, &ticket).await
            }
        };

        match result {
            Ok((external_id, external_url)) => {
                // Update ticket with external reference
                let labels = ticket.labels.0.clone();
                GeneratedTicket::update(
                    pool,
                    ticket_id,
                    &db::models::generated_ticket::UpdateGeneratedTicket {
                        title: None,
                        description: None,
                        priority: None,
                        labels: Some(serde_json::to_value(&labels).unwrap_or_default()),
                        status: Some(db::models::generated_ticket::TicketStatus::Pushed),
                        external_id: Some(external_id.clone()),
                        external_url: Some(external_url.clone()),
                    },
                )
                .await?;

                results.push(PushTicketResult {
                    ticket_id,
                    success: true,
                    external_id: Some(external_id),
                    external_url: Some(external_url),
                    error: None,
                });
            }
            Err(e) => {
                results.push(PushTicketResult {
                    ticket_id,
                    success: false,
                    external_id: None,
                    external_url: None,
                    error: Some(e),
                });
            }
        }
    }

    let success_count = results.iter().filter(|r| r.success).count();
    let error_count = results.len() - success_count;

    Ok(ResponseJson(ApiResponse::success(PushTicketsResponse {
        results,
        success_count,
        error_count,
    })))
}

/// Push a ticket to Jira
async fn push_to_jira(
    client: &Client,
    integration: &Integration,
    ticket: &GeneratedTicket,
) -> Result<(String, String), String> {
    // Parse credentials
    let creds: serde_json::Value = serde_json::from_str(&integration.credentials)
        .map_err(|e| format!("Invalid credentials: {}", e))?;

    let base_url = creds["url"]
        .as_str()
        .ok_or("Missing Jira URL in credentials")?;
    let email = creds["email"]
        .as_str()
        .ok_or("Missing email in credentials")?;
    let token = creds["token"]
        .as_str()
        .ok_or("Missing API token in credentials")?;

    // Build Jira issue payload
    let payload = json!({
        "fields": {
            "project": {
                "key": integration.project_key
            },
            "summary": ticket.title,
            "description": {
                "type": "doc",
                "version": 1,
                "content": [
                    {
                        "type": "paragraph",
                        "content": [
                            {
                                "type": "text",
                                "text": ticket.description
                            }
                        ]
                    }
                ]
            },
            "issuetype": {
                "name": "Story"
            },
            "priority": {
                "name": match ticket.priority {
                    db::models::generated_ticket::TicketPriority::Urgent => "Highest",
                    db::models::generated_ticket::TicketPriority::High => "High",
                    db::models::generated_ticket::TicketPriority::Medium => "Medium",
                    db::models::generated_ticket::TicketPriority::Low => "Low",
                }
            }
        }
    });

    // Create issue in Jira
    let response = client
        .post(format!("{}/rest/api/3/issue", base_url))
        .basic_auth(email, Some(token))
        .header("Content-Type", "application/json")
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Failed to connect to Jira: {}", e))?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Jira API error: {}", error_text));
    }

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse Jira response: {}", e))?;

    let issue_key = result["key"]
        .as_str()
        .ok_or("Missing issue key in response")?
        .to_string();
    let issue_url = format!("{}/browse/{}", base_url, issue_key);

    Ok((issue_key, issue_url))
}

/// Push a ticket to Linear
async fn push_to_linear(
    client: &Client,
    integration: &Integration,
    ticket: &GeneratedTicket,
) -> Result<(String, String), String> {
    // Parse credentials
    let creds: serde_json::Value = serde_json::from_str(&integration.credentials)
        .map_err(|e| format!("Invalid credentials: {}", e))?;

    let api_key = creds["apiKey"]
        .as_str()
        .ok_or("Missing Linear API key in credentials")?;

    // Map priority to Linear values (0=none, 1=urgent, 2=high, 3=medium, 4=low)
    let priority = match ticket.priority {
        db::models::generated_ticket::TicketPriority::Urgent => 1,
        db::models::generated_ticket::TicketPriority::High => 2,
        db::models::generated_ticket::TicketPriority::Medium => 3,
        db::models::generated_ticket::TicketPriority::Low => 4,
    };

    // Build GraphQL mutation
    let query = r#"
        mutation CreateIssue($teamId: String!, $title: String!, $description: String, $priority: Int) {
            issueCreate(input: {
                teamId: $teamId
                title: $title
                description: $description
                priority: $priority
            }) {
                success
                issue {
                    id
                    identifier
                    url
                }
            }
        }
    "#;

    // First, get team ID from team key
    let team_query = r#"
        query GetTeam($key: String!) {
            teams(filter: { key: { eq: $key } }) {
                nodes {
                    id
                }
            }
        }
    "#;

    let team_response = client
        .post("https://api.linear.app/graphql")
        .header("Authorization", api_key)
        .header("Content-Type", "application/json")
        .json(&json!({
            "query": team_query,
            "variables": {
                "key": integration.project_key
            }
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to connect to Linear: {}", e))?;

    if !team_response.status().is_success() {
        let error_text = team_response.text().await.unwrap_or_default();
        return Err(format!("Linear API error: {}", error_text));
    }

    let team_result: serde_json::Value = team_response
        .json()
        .await
        .map_err(|e| format!("Failed to parse Linear response: {}", e))?;

    let team_id = team_result["data"]["teams"]["nodes"][0]["id"]
        .as_str()
        .ok_or("Team not found in Linear")?;

    // Create the issue
    let response = client
        .post("https://api.linear.app/graphql")
        .header("Authorization", api_key)
        .header("Content-Type", "application/json")
        .json(&json!({
            "query": query,
            "variables": {
                "teamId": team_id,
                "title": ticket.title,
                "description": ticket.description,
                "priority": priority
            }
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to connect to Linear: {}", e))?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Linear API error: {}", error_text));
    }

    let result: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse Linear response: {}", e))?;

    let issue = &result["data"]["issueCreate"]["issue"];
    let issue_id = issue["identifier"]
        .as_str()
        .ok_or("Missing issue identifier in response")?
        .to_string();
    let issue_url = issue["url"]
        .as_str()
        .ok_or("Missing issue URL in response")?
        .to_string();

    Ok((issue_id, issue_url))
}

pub fn router(_deployment: &DeploymentImpl) -> Router<DeploymentImpl> {
    Router::new().route("/integrations/push", post(push_tickets))
}
