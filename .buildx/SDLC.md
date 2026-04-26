# Thesis SDLC

<!-- Last verified: 2026-04-18 by codebase exploration -->

## Project Management Tool [REQUIRED]

We use Linear for this project. Workspace: prk-smart.

**MCP server name**: linear

## How We Work [REQUIRED]

Solo developer (Prathik) + AI agents. Work is organized in Linear cycles. BuildX picks up tickets assigned to it from the active cycle and solves them sequentially by priority. Branch convention: `buildx/<ticket-id-lowercase>` off `dev`. Human merges PRs — BuildX creates but never merges.

Git worktrees (`.worktrees/`) are used for parallel feature development without branch switching.

## Active Work [REQUIRED]

Fetch all issues in the current active cycle assigned to the authenticated user. Filter to statuses: **Todo**, **Triage**, **Failed in Staging**, **Failed Prod**.

## Workflow Stages [REQUIRED]

| State name in Linear | What it means |
|---|---|
| Triage | Needs classification |
| Todo | Ready to be picked up |
| In Progress | Being worked on |
| CODE Review | PR open, code review in progress |
| Done | Merged and verified |
| Failed in Staging | Bounced from staging — needs investigation |
| Failed Prod | Bounced from production — needs investigation |

## State Transitions [REQUIRED]

- **BuildX picks up ticket** -> move to: In Progress
- **Coding complete, PR open** -> move to: CODE Review
- **NEEDS_CLARITY (halted)** -> leave in current state, add comment with specific questions
- **Pipeline failed** -> leave in current state, add comment with failure details
- **Human merges PR** -> move to: Done

## Ticket Structure [REQUIRED]

- **Title field**: title
- **Description field**: description (markdown)
- **Priority field**: priority (0=No priority, 1=Urgent, 2=High, 3=Medium, 4=Low)
- **Labels/tags field**: labels
- **Bug type**: label "bug"
- **Ticket ID prefix**: EQU (e.g., EQU-8, EQU-10)

## Commit Convention [REQUIRED]

Conventional commits: `type(scope): message`
- Types: `feat`, `fix`, `test`, `chore`, `docs`, `refactor`
- Scope: ticket ID when applicable, e.g., `feat(EQU-8): add Monte Carlo valuation engine`

## Definition of Done [REQUIRED]

A ticket is Done when:
1. Code is merged to `dev` branch
2. All backend tests pass (`pytest tests/ -v`)
3. All frontend tests pass (`npm test`)
4. E2E tests pass for affected flows (`npm run test:e2e`)
5. Feature works end-to-end (backend API returns correct data, frontend renders it correctly)

For analysis pipeline changes: the full ticker analysis flow must complete without errors and produce a valid report with all expected sections.

For financial metric changes: boundary-value tests must cover the exact thresholds (e.g., Beneish M-Score at -1.78, Altman Z-Score at 1.8).

## Additional Context [OPTIONAL]

Thesis is an AI-powered equity research platform. Data accuracy is critical — financial metrics (Beneish M-Score, Altman Z-Score, DCF valuations) must be precise. When in doubt, prefer correctness over speed.

The platform has two pipeline engines (LangGraph and CrewAI) feature-flagged via `PIPELINE_ENGINE` env var. Changes should work with the active engine unless the ticket specifies one. LangGraph is the default.

The monorepo has two services: `backend/` (Python/FastAPI, port 8001) and `frontend/` (React/Vite, port 5173). Both have their own CLAUDE.md/AGENT.md with service-specific conventions.
