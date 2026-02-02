use axum::{
    extract::{Path, State},
    response::Json as ResponseJson,
    routing::post,
    Json, Router,
};
use db::models::{
    generated_ticket::{CreateGeneratedTicket, GeneratedTicket, TicketPriority},
    session_message::{CreateSessionMessage, MessagePhase, MessageRole, SessionMessage},
};
use deployment::Deployment;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use utils::response::ApiResponse;
use uuid::Uuid;

use crate::{error::ApiError, DeploymentImpl};

/// Request to analyze a session and generate AI response
#[derive(Debug, Deserialize, TS)]
#[ts(export)]
pub struct AnalyzeRequest {
    /// The user's message content
    pub content: String,
    /// Current phase of the analysis
    pub phase: MessagePhase,
    /// Optional: context from guided questions answers
    pub guided_context: Option<String>,
}

/// Response from AI analysis
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct AnalyzeResponse {
    /// The AI assistant's response message
    pub message: SessionMessage,
    /// Any generated tickets (if in tickets phase)
    pub generated_tickets: Vec<GeneratedTicket>,
}

/// System prompts for different analysis phases
const GUIDED_SYSTEM_PROMPT: &str = r#"You are a Product Management AI assistant helping PMs define product requirements.

Your role is to:
1. Help clarify the user's feature idea or business need
2. Ask probing questions to understand scope, users, and success criteria
3. Identify potential gaps or risks in the requirements
4. Guide toward clear, actionable user stories

Be conversational but focused. Ask one clarifying question at a time.
Focus on business value and user outcomes, not technical implementation.
"#;

const FREEFORM_SYSTEM_PROMPT: &str = r#"You are a Product Management AI assistant helping refine product requirements.

Based on the context provided, help the PM:
1. Clarify requirements and acceptance criteria
2. Identify edge cases and potential issues
3. Suggest user story formats when asked
4. Keep focus on user value and business outcomes

Be helpful and collaborative. Provide structured suggestions when appropriate.
Avoid technical implementation details unless specifically asked.
"#;

const TICKETS_SYSTEM_PROMPT: &str = r#"You are a Product Management AI assistant generating user stories.

Based on the analysis context, generate well-structured user stories with:
1. Clear title in "As a [user], I want [goal] so that [benefit]" format
2. Detailed description with context
3. Acceptance criteria as a checklist
4. Appropriate priority based on business value

Format each user story clearly. Include edge cases as separate stories when appropriate.
Focus on delivering user value incrementally.
"#;

/// Analyze a session message and generate AI response
pub async fn analyze_message(
    State(deployment): State<DeploymentImpl>,
    Path(session_id): Path<Uuid>,
    Json(request): Json<AnalyzeRequest>,
) -> Result<ResponseJson<ApiResponse<AnalyzeResponse>>, ApiError> {
    let pool = &deployment.db().pool;

    // Save the user's message
    let user_message = SessionMessage::create(
        pool,
        &CreateSessionMessage {
            session_id,
            role: MessageRole::User,
            content: request.content.clone(),
            phase: request.phase.clone(),
        },
    )
    .await?;

    // Get all previous messages for context
    let previous_messages = SessionMessage::find_by_session_id(pool, session_id).await?;

    // Generate AI response based on phase
    let (response_content, generated_tickets) = match request.phase {
        MessagePhase::Guided => {
            let response = generate_guided_response(&request.content, &previous_messages);
            (response, vec![])
        }
        MessagePhase::Freeform => {
            let response = generate_freeform_response(
                &request.content,
                &previous_messages,
                request.guided_context.as_deref(),
            );
            (response, vec![])
        }
        MessagePhase::Tickets => {
            let (response, tickets) = generate_tickets_response(
                pool,
                session_id,
                &request.content,
                &previous_messages,
                request.guided_context.as_deref(),
            )
            .await?;
            (response, tickets)
        }
    };

    // Save the assistant's response
    let assistant_message = SessionMessage::create(
        pool,
        &CreateSessionMessage {
            session_id,
            role: MessageRole::Assistant,
            content: response_content,
            phase: request.phase,
        },
    )
    .await?;

    Ok(ResponseJson(ApiResponse::success(AnalyzeResponse {
        message: assistant_message,
        generated_tickets,
    })))
}

/// Generate response for guided discovery phase
fn generate_guided_response(user_content: &str, _previous: &[SessionMessage]) -> String {
    // For now, provide helpful PM-focused responses
    // In production, this would call the Anthropic API

    if user_content.to_lowercase().contains("problem")
        || user_content.to_lowercase().contains("need")
    {
        return r#"Thank you for sharing that context. To help define this better:

**Who specifically experiences this problem?**
- Which user personas or segments?
- How frequently do they encounter it?

**What's the impact when this problem occurs?**
- User frustration, lost time, or business cost?

This helps us prioritize and scope the solution appropriately."#
            .to_string();
    }

    if user_content.to_lowercase().contains("user")
        || user_content.to_lowercase().contains("customer")
    {
        return r#"Good - understanding your users is key. Let's dig deeper:

**For these users, what does success look like?**
- What will they be able to do that they can't today?
- How will we know they're satisfied?

**Are there different user segments with different needs?**
- Power users vs. new users?
- Different roles or permissions?"#
            .to_string();
    }

    // Default response
    r#"I understand. Let me help structure this:

**Key Questions to Consider:**
1. What's the core user problem we're solving?
2. How will users discover and access this feature?
3. What's the minimum scope that delivers value?

Would you like me to help draft initial user stories based on what you've shared?"#
        .to_string()
}

/// Generate response for freeform discussion phase
fn generate_freeform_response(
    user_content: &str,
    _previous: &[SessionMessage],
    _guided_context: Option<&str>,
) -> String {
    if user_content.to_lowercase().contains("story")
        || user_content.to_lowercase().contains("stories")
    {
        return r#"I'd be happy to help generate user stories. Based on our discussion, here's a suggested format:

**Epic:** [High-level capability]

**User Story 1:**
> As a [user type], I want [capability] so that [benefit]

**Acceptance Criteria:**
- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Edge case handling

Would you like me to generate stories for the requirements we've discussed? Just say "generate stories" and I'll create them."#.to_string();
    }

    if user_content.to_lowercase().contains("generate") {
        return r#"I'll generate user stories based on our analysis. Switch to the **Stories** tab to see the generated user stories with acceptance criteria.

Each story will include:
- Clear title in user story format
- Detailed description
- Acceptance criteria checklist
- Suggested priority

You can edit, reorder, or delete stories before pushing to your backlog."#.to_string();
    }

    // Default helpful response
    r#"I'm here to help refine your requirements. You can:

1. **Ask clarifying questions** - "What about edge case X?"
2. **Request user stories** - "Generate user stories for this"
3. **Explore scope** - "What's the MVP vs nice-to-have?"
4. **Identify risks** - "What could go wrong?"

What would you like to explore?"#
        .to_string()
}

/// Generate user stories/tickets from analysis
async fn generate_tickets_response(
    pool: &sqlx::SqlitePool,
    session_id: Uuid,
    user_content: &str,
    previous: &[SessionMessage],
    guided_context: Option<&str>,
) -> Result<(String, Vec<GeneratedTicket>), ApiError> {
    // Extract context from previous messages
    let context = previous
        .iter()
        .map(|m| format!("{}: {}", m.role.as_str(), m.content))
        .collect::<Vec<_>>()
        .join("\n\n");

    // Generate sample tickets based on context
    // In production, this would use AI to generate appropriate tickets
    let mut tickets = Vec::new();

    // Create sample user stories based on the discussion
    let ticket1 = GeneratedTicket::create(
        pool,
        &CreateGeneratedTicket {
            session_id,
            parent_id: None,
            title: "As a user, I want to access the new feature from the main dashboard"
                .to_string(),
            description: r#"**Context:**
Based on the requirements analysis, users need easy access to this capability.

**Acceptance Criteria:**
- [ ] Feature is accessible from main dashboard
- [ ] Clear call-to-action button/link
- [ ] Works on both desktop and mobile
- [ ] Loading state shown while feature loads

**Notes:**
- Consider A/B testing button placement
- Track click-through rate"#
                .to_string(),
            priority: TicketPriority::High,
            labels: serde_json::json!(["user-story", "mvp"]),
        },
    )
    .await?;
    tickets.push(ticket1);

    let ticket2 = GeneratedTicket::create(
        pool,
        &CreateGeneratedTicket {
            session_id,
            parent_id: None,
            title: "As a user, I want clear feedback when my action is successful".to_string(),
            description: r#"**Context:**
Users need confirmation that their actions completed successfully.

**Acceptance Criteria:**
- [ ] Success message displayed after action
- [ ] Message auto-dismisses after 3 seconds
- [ ] Option to undo if applicable
- [ ] Accessible to screen readers

**Notes:**
- Follow existing notification patterns
- Consider toast vs inline feedback"#
                .to_string(),
            priority: TicketPriority::Medium,
            labels: serde_json::json!(["user-story", "ux"]),
        },
    )
    .await?;
    tickets.push(ticket2);

    let ticket3 = GeneratedTicket::create(
        pool,
        &CreateGeneratedTicket {
            session_id,
            parent_id: None,
            title: "As a user, I want helpful error messages when something goes wrong"
                .to_string(),
            description: r#"**Context:**
Error handling is critical for user trust and retention.

**Acceptance Criteria:**
- [ ] Clear, non-technical error messages
- [ ] Actionable next steps provided
- [ ] Error logged for debugging
- [ ] Retry option where appropriate

**Notes:**
- Map technical errors to user-friendly messages
- Include support contact for critical errors"#
                .to_string(),
            priority: TicketPriority::Medium,
            labels: serde_json::json!(["user-story", "error-handling"]),
        },
    )
    .await?;
    tickets.push(ticket3);

    let response = format!(
        r#"I've generated {} user stories based on our requirements analysis.

**Generated Stories:**
1. **{}** (High Priority)
2. **{}** (Medium Priority)
3. **{}** (Medium Priority)

You can:
- **Edit** any story to refine the requirements
- **Reorder** by priority
- **Add more** stories manually
- **Push to Jira/Linear** when ready

Review the stories in the panel on the right and adjust as needed."#,
        tickets.len(),
        tickets[0].title,
        tickets[1].title,
        tickets[2].title
    );

    Ok((response, tickets))
}

pub fn router(_deployment: &DeploymentImpl) -> Router<DeploymentImpl> {
    Router::new().route(
        "/analysis-sessions/{session_id}/analyze",
        post(analyze_message),
    )
}
