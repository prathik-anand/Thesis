# Thesis Testing Strategy

<!-- Last verified: 2026-04-18 -->

## Philosophy

Thesis is a financial analysis tool. Data accuracy is critical — a rounding error in governance scores (Beneish M-Score, Altman Z-Score) could cause a false veto or a missed red flag. Test financial calculations with exact boundary values, not approximate ranges. Always mock external APIs — never call live services in tests.

## Backend

- **Framework**: pytest
- **Location**: `backend/tests/`
- **Run**: `cd backend && .venv/bin/python -m pytest tests/ -v`
- **Mocking**: `unittest.mock.patch` + `MagicMock` for external dependencies (yfinance, Gemini, settings)
- **No pytest-asyncio** — async tests need `asyncio.run()` wrappers
- **DB setup**: `cd backend && .venv/bin/alembic upgrade head` before integration tests

### What to test
- Pure financial calculations (governance gate, valuation engine) — boundary-value tests at exact thresholds
- Tool functions (`app/graph/tools.py`) — mock yfinance, verify transformations and edge cases
- Pipeline routing — verify feature flag behavior
- API endpoint contracts — request/response shapes, error codes

### What not to test
- CrewAI/LangGraph framework internals — test agent inputs/outputs, not the orchestration framework
- Migration files — verified by `alembic upgrade head` succeeding
- LLM response quality — that's prompt engineering, not unit testing

## Frontend

- **Unit/Integration**: Vitest + @testing-library/react + MSW (Mock Service Worker)
- **E2E**: Playwright
- **Location**: `frontend/tests/` (unit in `tests/unit/`, integration in `tests/integration/`, E2E as `*.spec.ts`)
- **Config**: `frontend/vitest.config.ts` (jsdom environment, V8 coverage), `frontend/playwright.config.ts`
- **MSW mocks**: handlers in `src/mocks/handlers.ts`, fixtures in `src/mocks/fixtures.ts`

### Running
```bash
cd frontend && npm test                # unit + integration
cd frontend && npm run test:unit       # unit only
cd frontend && npm run test:integration
cd frontend && npm run test:coverage   # with V8 coverage report
cd frontend && npm run test:e2e        # Playwright (auto-starts dev server)
cd frontend && npm run test:e2e:ui     # Playwright UI mode
```

### What to test
- Component behavior — user interactions, state transitions, conditional rendering
- API integration — MSW intercepts at the network level, test loading/success/error states
- Critical user flows (E2E) — ticker search -> analysis -> dashboard, veto display, chat follow-ups
- Financial data rendering — verify the dashboard displays metrics correctly, not just that it renders

### What not to test
- Third-party libraries (Recharts, Framer Motion) — test that you pass correct data, not that the library works
- Supabase Storage upload internals — mock the upload, test the UI interaction
- Pixel-perfect styling — test behavior, not appearance

## E2E Strategy

- Playwright auto-starts the frontend dev server
- Backend must be started separately on port 8001
- Frontend connects via `VITE_API_BASE_URL`
- Focus E2E on golden-path user journeys and critical edge cases (veto, failed analysis, empty states)

## Mocking Rules

| Dependency | Mock approach | Why |
|-----------|--------------|-----|
| yfinance | `@patch('yfinance.Ticker')` with MagicMock | Unofficial scraper, rate-limited, non-deterministic |
| Gemini LLM | Mock with deterministic responses | Expensive, non-deterministic, slow |
| External APIs | MSW handlers (frontend), unittest.mock (backend) | Tests must be fast, offline, reproducible |
| SSE streaming | EventSource stub in vitest.setup.ts | jsdom doesn't support EventSource natively |

## Known Flaky Areas

- **yfinance**: Returns inconsistent data or empty responses under rate limits — always mock
- **SSE streaming**: Timing-sensitive — use polling with timeout, not fixed sleep
- **localStorage caching**: Ticker cache has 24h TTL — tests that check cache need deterministic time control

## Services

| Service | Port | Health |
|---------|------|--------|
| Backend | 8001 | /health |
| Frontend | 5173 | / |
| PostgreSQL | 5432 | pg_isready |
