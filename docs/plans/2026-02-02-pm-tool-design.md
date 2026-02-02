# Vibe Kanban for PMs - Design Document

**Date:** 2026-02-02
**Status:** Approved

---

## Overview & Goals

### Product Vision

**One-liner:** A local-first tool that helps Product Managers analyze features and generate implementation-ready tickets for Jira/Linear.

### Core Goals

1. **Lower the barrier** - PMs can go from rough idea to structured tickets without deep technical knowledge
2. **Respect boundaries** - Business clarity is the tool's job; technical decisions stay with engineering
3. **Flexible input** - Support however PMs naturally work (ideas, docs, or repo context)
4. **Actionable output** - Not just analysis, but tickets ready for grooming

### What This Is NOT

- Not a replacement for dev planning tools
- Not an estimator (complexity insights are suggestions, not commitments)
- Not a project management tool (Jira/Linear remain the source of truth)
- Not a collaboration platform (v1 is single-user, local-first)

### Target Users

- Product Managers
- Digital Product Leaders
- (Collaboration with devs/tech leads via exports - not in-app for v1)

---

## User Entry Points

### Three Entry Points

**A) "I have an idea"**
- PM clicks "New Feature" and describes the concept in plain language
- Example: *"We need a way for users to export their data as CSV"*
- AI immediately begins guided questioning to shape the idea

**B) "I have a brief"**
- PM pastes or uploads existing content (PRD snippet, Slack thread, email, user feedback)
- AI parses the content and extracts: problem statement, proposed solution, constraints
- AI confirms understanding, then continues to guided questions for gaps

**C) "I want to add to this codebase"**
- PM connects a repo (local path or GitHub URL)
- PM describes what they want: *"Add dark mode support"*
- AI scans repo structure (surface-level by default), references it during analysis
- PM can ask "go deeper on X" to get file-level insights

Each path converges into the same guided flow, just with different starting context.

---

## Guided Questions Flow

After initial input, AI asks 4-6 structured questions (one at a time) to ensure complete context.

### Core Questions

1. **Who is this for?** - Target users/personas
2. **What problem does it solve?** - Pain point or goal being addressed
3. **What does success look like?** - Measurable outcomes
4. **What's out of scope?** - Explicit boundaries for v1
5. **Any constraints?** - Timeline, budget, technical limitations (optional)
6. **Existing context?** - Related features, past attempts, docs (optional)

### Adaptive Behavior

- If PM pasted a detailed brief, AI skips questions already answered
- AI confirms understanding before proceeding
- PM can go back to revise previous answers

---

## AI Analysis Output

### Output Structure

**1. Feature Summary** (always shown)
- One-paragraph description of what's being built
- Target users and problem being solved
- Success criteria restated

**2. User Stories** (always shown)
- Formatted as: *"As a [user], I want [action], so that [benefit]"*
- Typically 3-8 stories depending on feature complexity
- Prioritized: must-have vs. nice-to-have

**3. Acceptance Criteria** (always shown)
- Specific, testable conditions for each user story
- Written in PM-friendly language, not technical specs

**4. Edge Cases & Open Questions** (always shown)
- Scenarios the PM may not have considered
- Questions to discuss with engineering during grooming

**5. Technical Context** (optional, collapsed by default)
- If codebase connected: affected areas, suggested approach
- Clear disclaimer: *"These are AI suggestions for discussion - engineering owns final decisions"*
- PM can expand or ignore entirely

### Post-Analysis Interaction

PM can chat freely to refine the analysis, then proceed to ticket generation or export.

---

## Ticket Generation & Integration

### Ticket Structure

Each user story becomes a ticket with:
- **Title** - Clear, actionable
- **Description** - Context, acceptance criteria, edge cases
- **Labels/Tags** - Suggested based on content
- **Priority** - Suggested, PM can override
- **Links** - Related tickets linked as epic or parent/child

### Preview & Edit

Before pushing to Jira/Linear, PM can:
- Edit title, description, priority, labels
- Delete tickets that aren't needed
- Add manual tickets
- Reorder/re-parent tickets
- Split one ticket into multiple

### Integration Flow

1. Select destination (Jira or Linear)
2. Authenticate (OAuth, credentials stored locally)
3. Select project/team
4. Map fields (first-time setup)
5. Push and receive confirmation with links

### Supported Integrations (v1)

- **Linear** - Via MCP server (already available)
- **Jira** - Via REST API

---

## Export & Sharing

### Export Formats

- **Markdown (.md)** - Clean, portable, works in GitHub/Notion/Confluence
- **PDF** - Professional format for stakeholder review
- **JSON** - Raw structured data for power users (optional)

### Export Content Options

PM can choose to include:
- Feature Summary
- User Stories
- Acceptance Criteria
- Edge Cases & Questions
- Technical Context (optional)
- Generated Tickets (optional)

### Sharing Workflow (v1)

1. PM completes analysis
2. Exports as Markdown/PDF
3. Shares via Slack, email, or shared drive
4. Devs/tech leads review, provide feedback
5. PM refines in the tool if needed
6. PM pushes final tickets to Jira/Linear

---

## Technical Architecture

### What We Leverage From Vibe Kanban

- Rust backend (server, db, services pattern)
- React + TypeScript frontend with new design system
- MCP infrastructure for AI calls
- SQLite local storage
- `npx` distribution model
- Build tooling (pnpm, cargo, ts-rs)

### What We Repurpose

- Executors (run analysis prompts instead of coding agents)
- Task/session model (track analysis sessions instead of agent tasks)
- Settings/config system (add integration credentials)

### What We Add

- Jira/Linear API clients
- PM-focused UI pages and components
- Analysis-specific prompts and flows

### Backend Changes (Rust crates)

| Crate | Changes |
|-------|---------|
| `server` | New API endpoints for analysis sessions, ticket generation |
| `db` | New tables: `analysis_sessions`, `generated_tickets`, `integrations` |
| `services` | New service: `analysis_service` (orchestrates AI flow) |
| `executors` | Repurpose to run analysis prompts |
| NEW: `integrations` | Jira + Linear API clients, OAuth handling |

### Frontend Changes

| Area | Changes |
|------|---------|
| Pages | New: `/analyze`, `/analyze/:sessionId`, `/tickets/:sessionId` |
| Components | Entry point selector, guided questions, analysis viewer, ticket editor |
| Contexts | `AnalysisContext` for session state |

---

## Data Model

### New Tables

**`analysis_sessions`**
```sql
id              UUID PRIMARY KEY
title           TEXT
entry_type      TEXT (idea | brief | codebase)
initial_input   TEXT
repo_path       TEXT NULL
status          TEXT (in_progress | complete | archived)
created_at      TIMESTAMP
updated_at      TIMESTAMP
```

**`session_messages`**
```sql
id              UUID PRIMARY KEY
session_id      UUID FK -> analysis_sessions
role            TEXT (user | assistant | system)
content         TEXT
phase           TEXT (guided | freeform | tickets)
created_at      TIMESTAMP
```

**`generated_tickets`**
```sql
id              UUID PRIMARY KEY
session_id      UUID FK -> analysis_sessions
parent_id       UUID NULL (for epics/subtasks)
title           TEXT
description     TEXT
priority        TEXT
labels          JSON
status          TEXT (draft | pushed)
external_id     TEXT NULL (Jira/Linear ID after push)
external_url    TEXT NULL
created_at      TIMESTAMP
```

**`integrations`**
```sql
id              UUID PRIMARY KEY
provider        TEXT (jira | linear)
project_key     TEXT
credentials     TEXT (encrypted)
field_mappings  JSON
created_at      TIMESTAMP
```

---

## MVP Scope

### v1 (MVP)

- Hybrid AI interaction (guided questions -> free-form chat)
- Multiple entry points (rough idea, paste a brief, connect a repo)
- Business-focused output (user stories, acceptance criteria, edge cases)
- Optional technical insights (with disclaimer)
- Preview & edit tickets before push
- Jira + Linear integration (both)
- Export as Markdown/PDF for sharing

### Later Phases

- Interactive shareable links (requires deployment)
- Collaboration features (comments, approvals)
- Deep codebase analysis on demand
- Team workspaces
- Cloud-hosted SaaS option

---

## Open Questions for Implementation

1. Naming - Keep "Vibe Kanban for PMs" or rebrand?
2. AI model - Default to Claude, allow switching?
3. Prompt engineering - Separate prompts per phase or unified system prompt?
4. Migration path - How do existing Vibe Kanban users discover/adopt PM features?
