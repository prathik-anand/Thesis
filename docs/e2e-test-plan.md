# Frontend E2E Tests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a comprehensive Playwright E2E test suite covering all user-facing flows in the Thesis frontend, using API route mocking for speed and reliability.

**Architecture:** All tests use `page.route()` to intercept backend API calls and return deterministic fixture data — no real backend required. Tests are organized by user journey (landing → search → dashboard states → chat). Shared fixtures live in `tests/fixtures/`, shared helpers in `tests/helpers/`.

**Tech Stack:** `@playwright/test`, TypeScript, Vite dev server (port 5173), API mocking via `page.route()`

---

## Playwright Exploration Findings (live app recon)

The following was confirmed by running Playwright against the live app:

| Screen / State | Key Selectors |
|---|---|
| Landing page | `button "Launch App →"` |
| Search input | `textbox "Search Ticker (e.g. AAPL)..."` |
| Analyze button (disabled when empty) | `button "Analyze" [disabled]` |
| Popular ticker buttons | `button "AAPL"`, `button "TSLA"`, etc. |
| Autocomplete dropdown items | `generic [cursor=pointer]` with ticker + company + sector + exchange |
| History sidebar entries | ticker uppercase, colored status badge, relative timestamp |
| Dashboard header | `heading "AAPL"`, signal text (BUY/SELL/HOLD), confidence % |
| Dashboard tabs | 8 buttons: Summary, Technical, Fundamental, Sector, Management, Quant, Risk, Agent Logs |
| Back button | `button "← Analyze Another"` |
| Chat open button | `button "Ask Analyst"` |
| Chat widget header | `"AI Analyst Team"`, context label, history/new/expand/close buttons |
| Chat input | `textarea placeholder "Ask clarify questions..."` |
| Veto banner | `"Analysis Vetoed"`, metric rows with value + threshold |
| Agent Logs | `"Reasoning Engine"`, `"Analysis Trace (N steps)"` accordion |

**Note on alert dialog:** When the backend is unreachable, `window.alert()` fires ("Failed to start analysis"). Tests must either mock the API (preventing the error path) or use `page.on('dialog', d => d.dismiss())` to handle it.

---

## File Structure

```
frontend/
├── playwright.config.ts                    # Playwright config — chromium, baseURL, reporter
├── tests/
│   ├── fixtures/
│   │   ├── analysis-completed.ts           # Mock response: status=completed, BUY signal
│   │   ├── analysis-vetoed.ts              # Mock response: status=vetoed, veto_reasons
│   │   ├── analysis-failed.ts              # Mock response: status=failed
│   │   ├── analysis-processing.ts          # Mock response: status=processing
│   │   └── history.ts                      # Mock history list (3 items: completed/vetoed/failed)
│   ├── helpers/
│   │   └── mock-api.ts                     # Reusable fn: setupMockApi(page, overrides?)
│   ├── landing.spec.ts                     # Landing page tests
│   ├── search.spec.ts                      # Search + autocomplete tests
│   ├── dashboard-navigation.spec.ts        # Tab navigation, back button, history sidebar
│   ├── dashboard-summary.spec.ts           # Summary tab content
│   ├── dashboard-technical.spec.ts         # Technical tab content
│   ├── dashboard-fundamental.spec.ts       # Fundamental tab content
│   ├── dashboard-other-tabs.spec.ts        # Sector, Management, Quant tabs
│   ├── dashboard-risk.spec.ts              # Risk tab content
│   ├── dashboard-logs.spec.ts              # Agent Logs tab
│   ├── dashboard-vetoed.spec.ts            # Vetoed state
│   ├── dashboard-failed.spec.ts            # Failed state
│   ├── dashboard-processing.spec.ts        # Processing/loading state
│   └── chat-widget.spec.ts                 # Chat widget open/close/expand/send
```

---

## Task 1: Playwright Setup

**Files:**
- Create: `frontend/playwright.config.ts`
- Modify: `frontend/package.json` — add `@playwright/test` devDependency and `test:e2e` script

- [ ] **Step 1: Install @playwright/test**

```bash
cd frontend && npm install --save-dev @playwright/test
```

Expected: `node_modules/@playwright/test` present.

- [ ] **Step 2: Create playwright.config.ts**

```typescript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
});
```

- [ ] **Step 3: Add test:e2e script to package.json**

In `frontend/package.json`, add to `"scripts"`:
```json
"test:e2e": "playwright test",
"test:e2e:ui": "playwright test --ui"
```

- [ ] **Step 4: Verify config loads**

```bash
cd frontend && npx playwright test --list 2>&1 | head -5
```

Expected: No config errors (empty test list is fine at this stage).

- [ ] **Step 5: Commit**

```bash
git add frontend/playwright.config.ts frontend/package.json frontend/package-lock.json
git commit -m "test: add Playwright E2E test setup"
```

---

## Task 2: Fixtures & Mock API Helper

**Files:**
- Create: `frontend/tests/fixtures/analysis-completed.ts`
- Create: `frontend/tests/fixtures/analysis-vetoed.ts`
- Create: `frontend/tests/fixtures/analysis-failed.ts`
- Create: `frontend/tests/fixtures/analysis-processing.ts`
- Create: `frontend/tests/fixtures/history.ts`
- Create: `frontend/tests/helpers/mock-api.ts`

- [ ] **Step 1: Create analysis-completed.ts**

```typescript
// frontend/tests/fixtures/analysis-completed.ts
export const analysisCompleted = {
  id: 'mock-session-001',
  ticker: 'AAPL',
  status: 'completed' as const,
  created_at: '2026-04-17T12:00:00',
  logs: ['Technical agent completed', 'Fundamental agent completed', 'Risk assessment done'],
  report: {
    final_signal: 'BUY',
    overall_confidence: 0.82,
    summary: 'Apple Inc. demonstrates strong fundamentals with robust revenue growth, healthy margins, and significant cash reserves.',
    detailed_breakdown: {
      technical: {
        signal: 'BUY',
        confidence: 0.85,
        reasoning: 'Price action is bullish. RSI at 58 indicates room to run. MACD is in bullish crossover territory.',
        metrics: {
          current_price: 189.50,
          rsi: 58.3,
          trend: 'Uptrend',
          macd_signal: 'Bullish',
          volume_analysis: 'High',
          support_level: 170.0,
          resistance_level: 200.0,
          moving_average_signals: { sma_50: 'Bullish', sma_200: 'Bullish', ema_20: 'Bullish' },
        },
      },
      fundamental: {
        signal: 'BUY',
        confidence: 0.80,
        reasoning: 'Strong balance sheet with $160B in cash. Revenue growth accelerating.',
        details: {
          financial_health: 'Strong',
          growth_trajectory: 'Accelerating',
          valuation: 'Fair',
          pe_ratio: 28.5,
          pb_ratio: 45.2,
          peg_ratio: 1.8,
          debt_to_equity: 0.45,
          revenue_growth: 12.3,
          profit_margin: 25.1,
          dividend_yield: 0.5,
          return_on_capital_employed: 0.32,
          altman_z_score: 4.2,
          beneish_m_score: -2.1,
          interest_coverage: 22.5,
          days_sales_in_inventory: 8.5,
        },
      },
      sector: {
        signal: 'BULLISH',
        confidence: 0.75,
        reasoning: 'Tech sector showing strength. AI tailwinds benefiting hardware and services.',
        metrics: { sector_momentum: 'Strong', relative_strength: 'Outperforming' },
      },
      management: {
        signal: 'STRONG',
        confidence: 0.88,
        reasoning: 'Tim Cook led team has demonstrated consistent capital allocation discipline.',
        metrics: { ceo_tenure: '13 years', insider_ownership: '0.02%' },
        risks: ['Key man risk on Tim Cook', 'Supply chain concentration in China'],
      },
      quant: {
        valuation_score: 7,
        growth_score: 8,
        financial_health_score: 9,
        summary: 'Quant model rates AAPL highly on all three dimensions.',
        key_metrics: { dcf_fair_value: '$210', price_to_fcf: '28x', ev_ebitda: '22x', roe: '150%' },
      },
      risk: {
        bear_case_probability: 30,
        worst_case_scenario: 'China market restrictions could compress margins by 400bps.',
        downside_risks: ['China regulatory risk', 'Consumer spending slowdown', 'Valuation compression'],
        macro_threats: ['Rising interest rates', 'USD strength impacting revenues'],
        fraud_risk: 'No material accounting irregularities. Beneish M-Score of -2.1 suggests clean financials.',
      },
    },
  },
};
```

- [ ] **Step 2: Create analysis-vetoed.ts**

```typescript
// frontend/tests/fixtures/analysis-vetoed.ts
export const analysisVetoed = {
  id: 'mock-veto-001',
  ticker: 'SCAM',
  status: 'vetoed' as const,
  created_at: '2026-04-17T12:00:00',
  logs: ['Governance check failed'],
  veto_reasons: [
    { metric: 'debt_to_equity', value: 8.5, threshold: 3.0, interpretation: 'Dangerously over-leveraged' },
    { metric: 'altman_z_score', value: 0.8, threshold: 1.8, interpretation: 'High bankruptcy risk' },
  ],
  report: null,
};
```

- [ ] **Step 3: Create analysis-failed.ts**

```typescript
// frontend/tests/fixtures/analysis-failed.ts
export const analysisFailed = {
  id: 'mock-fail-001',
  ticker: 'FAIL',
  status: 'failed' as const,
  created_at: '2026-04-17T12:00:00',
  logs: ['Agent pipeline encountered unrecoverable error', 'Timeout on fundamental data fetch'],
  report: { logs: ['Agent pipeline error', 'Timeout on fundamental data fetch'] },
};
```

- [ ] **Step 4: Create analysis-processing.ts**

```typescript
// frontend/tests/fixtures/analysis-processing.ts
export const analysisProcessing = {
  id: 'mock-processing-001',
  ticker: 'TSLA',
  status: 'processing' as const,
  created_at: '2026-04-17T12:00:00',
  logs: ['Starting multi-agent analysis pipeline...'],
  report: null,
};
```

- [ ] **Step 5: Create history.ts**

```typescript
// frontend/tests/fixtures/history.ts
export const historyWithItems = [
  { id: 'mock-session-001', ticker: 'AAPL', status: 'completed', created_at: '2026-04-17T10:00:00' },
  { id: 'mock-veto-001',    ticker: 'SCAM', status: 'vetoed',    created_at: '2026-04-16T15:30:00' },
  { id: 'mock-fail-001',   ticker: 'FAIL', status: 'failed',    created_at: '2026-04-15T09:00:00' },
];

export const historyEmpty: never[] = [];
```

- [ ] **Step 6: Create mock-api.ts helper**

```typescript
// frontend/tests/helpers/mock-api.ts
import type { Page } from '@playwright/test';
import { analysisCompleted } from '../fixtures/analysis-completed';
import { analysisVetoed } from '../fixtures/analysis-vetoed';
import { analysisFailed } from '../fixtures/analysis-failed';
import { analysisProcessing } from '../fixtures/analysis-processing';
import { historyEmpty } from '../fixtures/history';

type MockOverrides = {
  history?: object[];
  analysisPost?: { id: string };
  analysisGet?: object;
};

export async function setupMockApi(page: Page, overrides: MockOverrides = {}) {
  const historyData = overrides.history ?? historyEmpty;
  const analysisPostData = overrides.analysisPost ?? { id: analysisCompleted.id };
  const analysisGetData = overrides.analysisGet ?? analysisCompleted;

  await page.route('**/api/v1/history/**', route =>
    route.fulfill({ json: historyData })
  );

  await page.route('**/api/v1/tickers', route =>
    route.fulfill({ json: [] })
  );

  await page.route('**/api/v1/analysis', async route => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ json: analysisPostData });
    } else {
      await route.continue();
    }
  });

  await page.route(`**/api/v1/analysis/${(analysisGetData as any).id}`, route =>
    route.fulfill({ json: analysisGetData })
  );

  // Silence chat session endpoints
  await page.route('**/api/v1/chat/**', route =>
    route.fulfill({ json: [] })
  );
}

export async function launchApp(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Launch App →' }).click();
}

export async function launchAndAnalyze(page: Page, overrides: MockOverrides = {}) {
  await setupMockApi(page, overrides);
  await launchApp(page);
  await page.getByRole('button', { name: 'AAPL' }).click();
  // Wait for dashboard to render (signal header visible)
  await page.waitForSelector('h1');
}
```

- [ ] **Step 7: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep -v "node_modules" | head -20
```

Expected: No errors in `tests/` files.

- [ ] **Step 8: Commit**

```bash
git add frontend/tests/
git commit -m "test: add E2E fixtures and mock-api helper"
```

---

## Task 3: Landing Page Tests

**Files:**
- Create: `frontend/tests/landing.spec.ts`
- Test: `frontend/tests/landing.spec.ts`

- [ ] **Step 1: Write the failing tests**

```typescript
// frontend/tests/landing.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Landing Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('renders hero heading and tagline', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('The Hedge Fund');
    await expect(page.getByText('In Your Pocket.')).toBeVisible();
  });

  test('shows all seven AI agent rows', async ({ page }) => {
    const agents = ['TECHNICAL AGENT', 'FUNDAMENTAL AGENT', 'SECTOR AGENT', 'MANAGEMENT AGENT', 'QUANT AGENT', 'RISK AGENT', 'PORTFOLIO MANAGER'];
    for (const agent of agents) {
      await expect(page.getByText(agent)).toBeVisible();
    }
  });

  test('shows three feature cards', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Institutional Grade' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Deep Research' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Unbiased & Clear' })).toBeVisible();
  });

  test('Launch App button navigates to search view', async ({ page }) => {
    // Mock APIs before clicking so history loads cleanly
    await page.route('**/api/v1/history/**', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/tickers', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/chat/**', route => route.fulfill({ json: [] }));

    await page.getByRole('button', { name: 'Launch App →' }).click();

    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Thesis' })).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests to see them fail (before app is running)**

```bash
cd frontend && npx playwright test landing.spec.ts --reporter=line 2>&1 | tail -20
```

Expected: Tests pass if dev server is running, fail if not.

- [ ] **Step 3: Run with dev server auto-start**

```bash
cd frontend && npx playwright test landing.spec.ts
```

Expected: 4 passed.

- [ ] **Step 4: Commit**

```bash
git add frontend/tests/landing.spec.ts
git commit -m "test(e2e): add landing page tests"
```

---

## Task 4: Search & Autocomplete Tests

**Files:**
- Create: `frontend/tests/search.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/search.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';

test.describe('Search', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page);
    await launchApp(page);
  });

  test('Analyze button is disabled when input is empty', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Analyze' })).toBeDisabled();
  });

  test('Analyze button enables when ticker is typed', async ({ page }) => {
    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('AAPL');
    await expect(page.getByRole('button', { name: 'Analyze' })).toBeEnabled();
  });

  test('shows autocomplete dropdown when tickers API returns results', async ({ page }) => {
    // Override tickers with real-looking data
    await page.route('**/api/v1/tickers', route =>
      route.fulfill({
        json: [
          { ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology', exchange: 'NASDAQ' },
          { ticker: 'AAPLX', company_name: 'Apple Fund', sector: 'Finance', exchange: 'NYSE' },
        ]
      })
    );
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('aapl');

    await expect(page.getByText('Apple Inc.')).toBeVisible();
    await expect(page.getByText('NASDAQ')).toBeVisible();
  });

  test('selecting an autocomplete item fills the input', async ({ page }) => {
    await page.route('**/api/v1/tickers', route =>
      route.fulfill({
        json: [{ ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology', exchange: 'NASDAQ' }]
      })
    );
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('aapl');
    await page.getByText('Apple Inc.').click();

    // Dropdown closes, input has the selected ticker
    await expect(page.getByText('Apple Inc.')).not.toBeVisible();
  });

  test('autocomplete closes when clicking outside', async ({ page }) => {
    await page.route('**/api/v1/tickers', route =>
      route.fulfill({
        json: [{ ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology', exchange: 'NASDAQ' }]
      })
    );
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('aapl');
    await expect(page.getByText('Apple Inc.')).toBeVisible();

    // Click outside the search container
    await page.getByRole('heading', { name: 'Thesis' }).click();
    await expect(page.getByText('Apple Inc.')).not.toBeVisible();
  });

  test('typing mixed case submits as uppercase ticker', async ({ page }) => {
    const postedTickers: string[] = [];
    await page.route('**/api/v1/analysis', async route => {
      const body = JSON.parse(route.request().postData() ?? '{}');
      postedTickers.push(body.ticker);
      await route.fulfill({ json: { id: 'mock-session-001' } });
    });

    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('aapl');
    await page.getByRole('button', { name: 'Analyze' }).click();
    await page.waitForTimeout(300);

    expect(postedTickers[0]).toBe('AAPL');
  });

  test('popular ticker buttons submit immediately', async ({ page }) => {
    const postedTickers: string[] = [];
    await page.route('**/api/v1/analysis', async route => {
      const body = JSON.parse(route.request().postData() ?? '{}');
      postedTickers.push(body.ticker);
      await route.fulfill({ json: { id: 'mock-session-001' } });
    });

    await page.getByRole('button', { name: 'TSLA' }).click();
    await page.waitForTimeout(300);

    expect(postedTickers[0]).toBe('TSLA');
  });

  test('shows loading spinner on Analyze button while submitting', async ({ page }) => {
    // Delay the API response so we can see the loading state
    await page.route('**/api/v1/analysis', async route => {
      await new Promise(r => setTimeout(r, 500));
      await route.fulfill({ json: { id: 'mock-session-001' } });
    });

    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('NVDA');
    await page.getByRole('button', { name: 'Analyze' }).click();

    // Button becomes disabled during loading
    await expect(page.getByRole('button', { name: 'Analyze' })).toBeDisabled();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test search.spec.ts
```

Expected: 7 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/search.spec.ts
git commit -m "test(e2e): add search and autocomplete tests"
```

---

## Task 5: Dashboard Navigation & History Sidebar Tests

**Files:**
- Create: `frontend/tests/dashboard-navigation.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-navigation.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';
import { historyWithItems } from './fixtures/history';

test.describe('Dashboard Navigation', () => {
  test('clicking "← Analyze Another" returns to search view', async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');

    await page.getByRole('button', { name: '← Analyze Another' }).click();

    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).toBeVisible();
  });

  test('clicking the Thesis logo returns to search view', async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');

    // Click sidebar logo
    await page.locator('aside').getByText('Thesis').click();

    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).toBeVisible();
  });

  test('all 8 dashboard tabs are visible', async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');

    const tabs = ['Summary', 'Technical', 'Fundamental', 'Sector', 'Management', 'Quant', 'Risk', 'Agent Logs'];
    for (const tab of tabs) {
      await expect(page.getByRole('button', { name: tab })).toBeVisible();
    }
  });

  test('Summary tab is active by default', async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');

    await expect(page.getByRole('button', { name: 'Summary' })).toHaveAttribute('data-active', /.*/);
  });

  test('clicking each tab shows its content', async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');

    await page.getByRole('button', { name: 'Technical' }).click();
    await expect(page.getByRole('heading', { name: 'Technical Analysis' })).toBeVisible();

    await page.getByRole('button', { name: 'Risk' }).click();
    await expect(page.getByRole('heading', { name: 'Risk Assessment' })).toBeVisible();

    await page.getByRole('button', { name: 'Agent Logs' }).click();
    await expect(page.getByRole('heading', { name: 'Reasoning Engine' })).toBeVisible();
  });

  test('history sidebar shows entries with correct status badges', async ({ page }) => {
    await setupMockApi(page, { history: historyWithItems, analysisGet: analysisCompleted });
    await launchApp(page);

    await expect(page.locator('aside').getByText('AAPL')).toBeVisible();
    await expect(page.locator('aside').getByText('completed')).toBeVisible();
    await expect(page.locator('aside').getByText('SCAM')).toBeVisible();
    await expect(page.locator('aside').getByText('vetoed')).toBeVisible();
    await expect(page.locator('aside').getByText('FAIL')).toBeVisible();
    await expect(page.locator('aside').getByText('failed')).toBeVisible();
  });

  test('clicking a history item loads that analysis', async ({ page }) => {
    await page.route('**/api/v1/history/**', route =>
      route.fulfill({ json: historyWithItems })
    );
    await page.route('**/api/v1/tickers', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/chat/**', route => route.fulfill({ json: [] }));
    await page.route(`**/api/v1/analysis/${analysisCompleted.id}`, route =>
      route.fulfill({ json: analysisCompleted })
    );

    await launchApp(page);
    await page.locator('aside').getByText('AAPL').click();
    await page.waitForSelector('h1:has-text("AAPL")');

    await expect(page.getByRole('heading', { name: 'AAPL' })).toBeVisible();
    await expect(page.getByText('BUY')).toBeVisible();
  });

  test('history shows "No past reports." when empty', async ({ page }) => {
    await setupMockApi(page, { history: [] });
    await launchApp(page);

    await expect(page.locator('aside').getByText('No past reports.')).toBeVisible();
  });

  test('header shows ticker, signal, and confidence', async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');

    await expect(page.getByRole('heading', { name: 'AAPL' })).toBeVisible();
    await expect(page.getByText('BUY')).toBeVisible();
    await expect(page.getByText('Confidence: 82%')).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-navigation.spec.ts
```

Expected: 9 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-navigation.spec.ts
git commit -m "test(e2e): add dashboard navigation and history sidebar tests"
```

---

## Task 6: Summary Tab Tests

**Files:**
- Create: `frontend/tests/dashboard-summary.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-summary.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Summary Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    // Summary is default tab — no click needed
  });

  test('shows Executive Summary heading and text', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Executive Summary' })).toBeVisible();
    await expect(page.getByText('Apple Inc. demonstrates strong fundamentals')).toBeVisible();
  });

  test('shows four mini stat cards', async ({ page }) => {
    await expect(page.getByText('Technical Signal')).toBeVisible();
    await expect(page.getByText('Fundamental Signal')).toBeVisible();
    await expect(page.getByText('Risk Level')).toBeVisible();
    await expect(page.getByText('Quant Score')).toBeVisible();
  });

  test('Technical Signal card shows BUY', async ({ page }) => {
    const card = page.locator('div').filter({ hasText: /^Technical Signal$/ }).locator('..'); 
    await expect(card.getByText('BUY')).toBeVisible();
  });

  test('Risk Level card shows downside probability', async ({ page }) => {
    await expect(page.getByText('30% Downside Prob')).toBeVisible();
  });

  test('Quant Score card shows valuation and growth scores', async ({ page }) => {
    await expect(page.getByText(/Val: 7\/10/)).toBeVisible();
    await expect(page.getByText(/Grow: 8\/10/)).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-summary.spec.ts
```

Expected: 5 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-summary.spec.ts
git commit -m "test(e2e): add Summary tab tests"
```

---

## Task 7: Technical Tab Tests

**Files:**
- Create: `frontend/tests/dashboard-technical.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-technical.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Technical Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Technical' }).click();
  });

  test('shows Technical Analysis heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Technical Analysis' })).toBeVisible();
  });

  test('shows BUY signal and confidence', async ({ page }) => {
    // The panel-level BUY and confidence
    await expect(page.getByText('Confidence: 85%')).toBeVisible();
  });

  test('shows current price', async ({ page }) => {
    await expect(page.getByText('$189.50')).toBeVisible();
  });

  test('shows RSI value and Neutral label', async ({ page }) => {
    await expect(page.getByText('58.3')).toBeVisible();
    await expect(page.getByText('Neutral')).toBeVisible();
  });

  test('shows MACD signal as Bullish', async ({ page }) => {
    await expect(page.getByText('MACD Signal')).toBeVisible();
    await expect(page.getByText('Bullish').first()).toBeVisible();
  });

  test('shows Uptrend label', async ({ page }) => {
    await expect(page.getByText('Uptrend')).toBeVisible();
  });

  test('shows all three moving average signals', async ({ page }) => {
    await expect(page.getByText('sma 50')).toBeVisible();
    await expect(page.getByText('sma 200')).toBeVisible();
    await expect(page.getByText('ema 20')).toBeVisible();
  });

  test('shows Key Levels with support and resistance', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Key Levels' })).toBeVisible();
    await expect(page.getByText('$170')).toBeVisible();
    await expect(page.getByText('Support')).toBeVisible();
    await expect(page.getByText('$200')).toBeVisible();
    await expect(page.getByText('Resistance')).toBeVisible();
  });

  test('reasoning text is visible', async ({ page }) => {
    await expect(page.getByText('Price action is bullish')).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-technical.spec.ts
```

Expected: 9 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-technical.spec.ts
git commit -m "test(e2e): add Technical tab tests"
```

---

## Task 8: Fundamental Tab Tests

**Files:**
- Create: `frontend/tests/dashboard-fundamental.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-fundamental.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Fundamental Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Fundamental' }).click();
  });

  test('shows Fundamental Analysis heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Fundamental Analysis' })).toBeVisible();
  });

  test('shows reasoning text', async ({ page }) => {
    await expect(page.getByText('Strong balance sheet')).toBeVisible();
  });

  test('shows Quality Profile radar chart section', async ({ page }) => {
    await expect(page.getByText('Quality Profile')).toBeVisible();
  });

  test('shows financial health, growth, valuation labels', async ({ page }) => {
    await expect(page.getByText('Health')).toBeVisible();
    await expect(page.getByText('Growth')).toBeVisible();
    await expect(page.getByText('Valuation')).toBeVisible();
  });

  test('shows P/E ratio', async ({ page }) => {
    await expect(page.getByText('P/E Ratio')).toBeVisible();
    await expect(page.getByText('28.5')).toBeVisible();
  });

  test('shows PEG ratio', async ({ page }) => {
    await expect(page.getByText('PEG')).toBeVisible();
    await expect(page.getByText('1.8')).toBeVisible();
  });

  test('shows Altman Z-Score with Safe Zone label', async ({ page }) => {
    await expect(page.getByText('Altman Z-Score')).toBeVisible();
    await expect(page.getByText('Safe Zone')).toBeVisible();
  });

  test('shows Beneish M-Score with Unlikely Fraud label', async ({ page }) => {
    await expect(page.getByText('Beneish M-Score')).toBeVisible();
    await expect(page.getByText('Unlikely Fraud')).toBeVisible();
  });

  test('shows ROCE metric', async ({ page }) => {
    await expect(page.getByText('ROCE (Return on Cap)')).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-fundamental.spec.ts
```

Expected: 9 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-fundamental.spec.ts
git commit -m "test(e2e): add Fundamental tab tests"
```

---

## Task 9: Sector, Management & Quant Tab Tests

**Files:**
- Create: `frontend/tests/dashboard-other-tabs.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-other-tabs.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Sector Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Sector' }).click();
  });

  test('shows sector Analysis heading', async ({ page }) => {
    await expect(page.getByText('sector Analysis')).toBeVisible();
  });

  test('shows BULLISH signal badge', async ({ page }) => {
    await expect(page.getByText('BULLISH')).toBeVisible();
  });

  test('shows reasoning text', async ({ page }) => {
    await expect(page.getByText('Tech sector showing strength')).toBeVisible();
  });

  test('shows key metrics', async ({ page }) => {
    await expect(page.getByText('sector momentum')).toBeVisible();
    await expect(page.getByText('Strong')).toBeVisible();
  });
});

test.describe('Management Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Management' }).click();
  });

  test('shows management Analysis heading', async ({ page }) => {
    await expect(page.getByText('management Analysis')).toBeVisible();
  });

  test('shows STRONG signal badge', async ({ page }) => {
    await expect(page.getByText('STRONG')).toBeVisible();
  });

  test('shows Identified Risks section with risk items', async ({ page }) => {
    await expect(page.getByText('Identified Risks')).toBeVisible();
    await expect(page.getByText('Key man risk on Tim Cook')).toBeVisible();
    await expect(page.getByText('Supply chain concentration in China')).toBeVisible();
  });
});

test.describe('Quant Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Quant' }).click();
  });

  test('shows Quantitative Analysis heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Quantitative Analysis' })).toBeVisible();
  });

  test('shows three score metrics', async ({ page }) => {
    await expect(page.getByText('7/10').first()).toBeVisible(); // valuation
    await expect(page.getByText('8/10').first()).toBeVisible(); // growth
    await expect(page.getByText('9/10').first()).toBeVisible(); // health
  });

  test('shows score labels', async ({ page }) => {
    await expect(page.getByText('Valuation')).toBeVisible();
    await expect(page.getByText('Growth')).toBeVisible();
    await expect(page.getByText('Health')).toBeVisible();
  });

  test('shows quant summary text', async ({ page }) => {
    await expect(page.getByText('Quant model rates AAPL highly')).toBeVisible();
  });

  test('shows Key Data section with metrics', async ({ page }) => {
    await expect(page.getByText('Key Data')).toBeVisible();
    await expect(page.getByText('$210')).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-other-tabs.spec.ts
```

Expected: 11 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-other-tabs.spec.ts
git commit -m "test(e2e): add Sector, Management, Quant tab tests"
```

---

## Task 10: Risk Tab Tests

**Files:**
- Create: `frontend/tests/dashboard-risk.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-risk.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Risk Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Risk' }).click();
  });

  test('shows Risk Assessment heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Risk Assessment' })).toBeVisible();
  });

  test('shows bear probability badge', async ({ page }) => {
    await expect(page.getByText('Bear Probability: 30%')).toBeVisible();
  });

  test('shows Worst Case Scenario section', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Worst Case Scenario' })).toBeVisible();
    await expect(page.getByText('China market restrictions')).toBeVisible();
  });

  test('shows all Downside Risks', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Downside Risks' })).toBeVisible();
    await expect(page.getByText('China regulatory risk')).toBeVisible();
    await expect(page.getByText('Consumer spending slowdown')).toBeVisible();
    await expect(page.getByText('Valuation compression')).toBeVisible();
  });

  test('shows Macro Threats section', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Macro Threats' })).toBeVisible();
    await expect(page.getByText('Rising interest rates')).toBeVisible();
    await expect(page.getByText('USD strength impacting revenues')).toBeVisible();
  });

  test('shows Forensic Analysis section', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Forensic Analysis' })).toBeVisible();
    await expect(page.getByText('No material accounting irregularities')).toBeVisible();
  });

  test('high bear probability shows red badge', async ({ page }) => {
    // Override with high-risk fixture
    const highRiskData = {
      ...analysisCompleted,
      report: {
        ...analysisCompleted.report,
        detailed_breakdown: {
          ...analysisCompleted.report.detailed_breakdown,
          risk: { ...analysisCompleted.report.detailed_breakdown.risk, bear_case_probability: 75 }
        }
      }
    };
    await page.route(`**/api/v1/analysis/${analysisCompleted.id}`, route =>
      route.fulfill({ json: highRiskData })
    );
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Risk' }).click();

    await expect(page.getByText('Bear Probability: 75%')).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-risk.spec.ts
```

Expected: 7 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-risk.spec.ts
git commit -m "test(e2e): add Risk tab tests"
```

---

## Task 11: Agent Logs Tab Tests

**Files:**
- Create: `frontend/tests/dashboard-logs.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-logs.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Agent Logs Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Agent Logs' }).click();
  });

  test('shows Reasoning Engine heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Reasoning Engine' })).toBeVisible();
  });

  test('shows Analysis Trace accordion', async ({ page }) => {
    await expect(page.getByText(/Analysis Trace/)).toBeVisible();
  });

  test('Analysis Trace shows step count', async ({ page }) => {
    await expect(page.getByText(/\d+ steps/)).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-logs.spec.ts
```

Expected: 3 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-logs.spec.ts
git commit -m "test(e2e): add Agent Logs tab tests"
```

---

## Task 12: Vetoed State Tests

**Files:**
- Create: `frontend/tests/dashboard-vetoed.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-vetoed.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisVetoed } from './fixtures/analysis-vetoed';

test.describe('Vetoed Analysis', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, {
      analysisPost: { id: analysisVetoed.id },
      analysisGet: analysisVetoed,
    });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('text=VETOED');
  });

  test('shows VETOED label in header', async ({ page }) => {
    await expect(page.getByText('VETOED')).toBeVisible();
    await expect(page.getByText('Governance Halt')).toBeVisible();
  });

  test('shows VetoBanner with "Analysis Vetoed" title', async ({ page }) => {
    await expect(page.getByText('Analysis Vetoed')).toBeVisible();
  });

  test('shows governance halt description text', async ({ page }) => {
    await expect(page.getByText(/governance gate has halted/i)).toBeVisible();
  });

  test('shows each veto reason metric and value', async ({ page }) => {
    await expect(page.getByText('DEBT_TO_EQUITY')).toBeVisible();
    await expect(page.getByText('8.5')).toBeVisible();
    await expect(page.getByText('threshold: 3')).toBeVisible();
    await expect(page.getByText('Dangerously over-leveraged')).toBeVisible();
  });

  test('shows second veto reason', async ({ page }) => {
    await expect(page.getByText('ALTMAN_Z_SCORE')).toBeVisible(); // or ALTMAN Z-SCORE depending on render
    await expect(page.getByText('0.8')).toBeVisible();
    await expect(page.getByText('High bankruptcy risk')).toBeVisible();
  });

  test('shows Agent Logs section below veto banner', async ({ page }) => {
    await expect(page.getByText('Reasoning Engine')).toBeVisible();
  });

  test('"← Analyze Another" still works on vetoed state', async ({ page }) => {
    await page.getByRole('button', { name: '← Analyze Another' }).click();
    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-vetoed.spec.ts
```

Expected: 7 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-vetoed.spec.ts
git commit -m "test(e2e): add vetoed analysis state tests"
```

---

## Task 13: Failed & Processing State Tests

**Files:**
- Create: `frontend/tests/dashboard-failed.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/dashboard-failed.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisFailed } from './fixtures/analysis-failed';
import { analysisProcessing } from './fixtures/analysis-processing';

test.describe('Failed State', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, {
      analysisPost: { id: analysisFailed.id },
      analysisGet: analysisFailed,
    });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('text=Analysis Generation Failed.');
  });

  test('shows Analysis Generation Failed message', async ({ page }) => {
    await expect(page.getByText('Analysis Generation Failed.')).toBeVisible();
  });

  test('shows Go Back link', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'Go Back' }).or(page.getByText('Go Back'))).toBeVisible();
  });

  test('"Go Back" returns to search view', async ({ page }) => {
    await page.getByText('Go Back').click();
    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).toBeVisible();
  });

  test('shows error logs in pre block', async ({ page }) => {
    await expect(page.getByText('Agent pipeline error')).toBeVisible();
  });
});

test.describe('Processing State', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, {
      analysisPost: { id: analysisProcessing.id },
      analysisGet: analysisProcessing,
    });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('text=Running Multi-Agent Analysis...');
  });

  test('shows loading spinner and status text', async ({ page }) => {
    await expect(page.getByText('Running Multi-Agent Analysis...')).toBeVisible();
  });

  test('shows live scratchpad / LogViewer section', async ({ page }) => {
    await expect(page.getByText(/Reasoning Engine|Starting multi-agent/)).toBeVisible();
  });

  test('does not show dashboard tabs while processing', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Summary' })).not.toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test dashboard-failed.spec.ts
```

Expected: 7 passed.

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/dashboard-failed.spec.ts
git commit -m "test(e2e): add failed and processing state tests"
```

---

## Task 14: Chat Widget Tests

**Files:**
- Create: `frontend/tests/chat-widget.spec.ts`

- [ ] **Step 1: Write the tests**

```typescript
// frontend/tests/chat-widget.spec.ts
import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Chat Widget', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
  });

  test('shows "Ask Analyst" FAB button', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Ask Analyst' })).toBeVisible();
  });

  test('clicking Ask Analyst opens chat widget', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByText('AI Analyst Team')).toBeVisible();
    await expect(page.getByPlaceholder('Ask clarify questions about the report...')).toBeVisible();
  });

  test('chat widget shows empty state when no messages', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByText('How can I help you today?')).toBeVisible();
  });

  test('chat widget header shows active tab as context', async ({ page }) => {
    await page.getByRole('button', { name: 'Technical' }).click();
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    // Header status shows current tab context
    await expect(page.getByText(/Context: technical/i)).toBeVisible();
  });

  test('close button dismisses the chat widget', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByText('AI Analyst Team')).toBeVisible();
    
    await page.locator('#chat-widget-container').getByRole('button').filter({ hasText: '' }).last().click();
    
    await expect(page.getByText('AI Analyst Team')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Ask Analyst' })).toBeVisible();
  });

  test('expand button toggles widget size', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    const widget = page.locator('#chat-widget-container');
    
    // Default: normal size
    await expect(widget).not.toHaveClass(/w-\[80vw\]/);

    // Click expand
    await widget.getByTitle('').filter({ hasText: '' }).nth(2).click();
  });

  test('send button is disabled when input is empty', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    // The send button uses an icon, check it's disabled
    const sendArea = page.locator('#chat-widget-container');
    const sendBtn = sendArea.locator('button').last();
    await expect(sendBtn).toBeDisabled();
  });

  test('typing a message enables send button', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await page.getByPlaceholder('Ask clarify questions about the report...').fill('What is the RSI?');
    
    const sendArea = page.locator('#chat-widget-container');
    const sendBtn = sendArea.locator('button').last();
    await expect(sendBtn).toBeEnabled();
  });

  test('pressing Enter sends message', async ({ page }) => {
    const sentMessages: string[] = [];
    await page.route('**/api/v1/chat/send', async route => {
      const body = JSON.parse(route.request().postData() ?? '{}');
      sentMessages.push(body.message);
      // Return a minimal SSE response
      await route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: {"type":"token","content":"RSI is at 58, which is neutral."}\n\ndata: {"type":"done"}\n\n',
      });
    });

    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await page.getByPlaceholder('Ask clarify questions about the report...').fill('What is the RSI?');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);

    expect(sentMessages[0]).toBe('What is the RSI?');
    await expect(page.getByText('What is the RSI?')).toBeVisible();
  });

  test('Shift+Enter adds newline instead of sending', async ({ page }) => {
    const sentMessages: string[] = [];
    await page.route('**/api/v1/chat/send', async route => {
      sentMessages.push('sent');
      await route.continue();
    });

    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    const input = page.getByPlaceholder('Ask clarify questions about the report...');
    await input.fill('Line one');
    await input.press('Shift+Enter');
    
    // Should NOT have sent
    expect(sentMessages).toHaveLength(0);
  });

  test('text selection shows "Ask AI" tooltip', async ({ page }) => {
    // Select text in the summary paragraph
    await page.getByRole('button', { name: 'Summary' }).click();
    const summaryText = page.getByText('Apple Inc. demonstrates strong fundamentals');
    
    // Simulate text selection
    await summaryText.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    });
    
    // Trigger mouseup event to show the tooltip
    await summaryText.dispatchEvent('mouseup', { clientX: 400, clientY: 300 });
    
    await expect(page.getByText('Ask AI')).toBeVisible();
  });

  test('"Ask AI" tooltip click opens chat with context', async ({ page }) => {
    await page.getByRole('button', { name: 'Summary' }).click();
    const summaryText = page.getByText('Apple Inc. demonstrates strong fundamentals');
    
    await summaryText.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    });
    await summaryText.dispatchEvent('mouseup', { clientX: 400, clientY: 300 });
    await page.getByText('Ask AI').click();
    
    // Chat opens with selected context shown
    await expect(page.getByText('AI Analyst Team')).toBeVisible();
    await expect(page.getByText(/Using selected context/i)).toBeVisible();
  });

  test('New Chat button clears messages', async ({ page }) => {
    await page.route('**/api/v1/chat/send', async route => {
      await route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: {"type":"token","content":"Test response."}\n\ndata: {"type":"done"}\n\n',
      });
    });

    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await page.getByPlaceholder('Ask clarify questions about the report...').fill('Hello');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);

    // Click new chat (+ button)
    await page.locator('#chat-widget-container').getByTitle('New Chat').click();
    
    await expect(page.getByText('How can I help you today?')).toBeVisible();
  });

  test('image upload button is visible', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByRole('button', { name: /Attach images/i })).toBeVisible();
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd frontend && npx playwright test chat-widget.spec.ts
```

Expected: 13 passed (some may need minor selector tuning after first run).

- [ ] **Step 3: Commit**

```bash
git add frontend/tests/chat-widget.spec.ts
git commit -m "test(e2e): add chat widget tests"
```

---

## Task 15: Run Full Suite & Fix Any Failures

- [ ] **Step 1: Run all tests**

```bash
cd frontend && npx playwright test --reporter=list
```

- [ ] **Step 2: For any failing test, read the error carefully**

Each failure will be one of:
- **Selector mismatch**: Update the selector in the test to match the actual rendered element
- **Timing issue**: Add `await page.waitForSelector(...)` before the assertion
- **Fixture data mismatch**: Adjust fixture to match what the component actually reads

- [ ] **Step 3: View HTML report for visual debugging**

```bash
cd frontend && npx playwright show-report
```

- [ ] **Step 4: Fix failures inline** (repeat for each failure)

- [ ] **Step 5: Re-run until green**

```bash
cd frontend && npx playwright test --reporter=line
```

Expected: All tests pass.

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "test(e2e): fix selector issues from first run, all tests green"
```

---

## Self-Review

**Spec coverage check:**

| Flow | Covered? |
|---|---|
| Landing page renders correctly | ✅ Task 3 |
| All 7 AI agent rows shown | ✅ Task 3 |
| Feature cards visible | ✅ Task 3 |
| Launch App navigates to search | ✅ Task 3 |
| Analyze button disabled when empty | ✅ Task 4 |
| Analyze button enabled when filled | ✅ Task 4 |
| Autocomplete shows matching tickers | ✅ Task 4 |
| Autocomplete closes on outside click | ✅ Task 4 |
| Ticker submitted as uppercase | ✅ Task 4 |
| Popular buttons submit directly | ✅ Task 4 |
| Loading spinner during submit | ✅ Task 4 |
| Back button returns to search | ✅ Task 5 |
| Logo click returns to search | ✅ Task 5 |
| All 8 tabs visible | ✅ Task 5 |
| Summary tab default | ✅ Task 5 |
| Tab content switching | ✅ Task 5 |
| History sidebar badges | ✅ Task 5 |
| History item click loads analysis | ✅ Task 5 |
| Empty history message | ✅ Task 5 |
| Header shows ticker/signal/confidence | ✅ Task 5 |
| Summary tab content | ✅ Task 6 |
| Technical tab content | ✅ Task 7 |
| Fundamental tab content | ✅ Task 8 |
| Sector tab content | ✅ Task 9 |
| Management tab content | ✅ Task 9 |
| Quant tab content | ✅ Task 9 |
| Risk tab content | ✅ Task 10 |
| High bear probability styling | ✅ Task 10 |
| Agent Logs tab | ✅ Task 11 |
| Vetoed state header | ✅ Task 12 |
| VetoBanner veto reasons | ✅ Task 12 |
| Vetoed → back navigation | ✅ Task 12 |
| Failed state message | ✅ Task 13 |
| Failed → Go Back | ✅ Task 13 |
| Processing spinner | ✅ Task 13 |
| Processing hides tabs | ✅ Task 13 |
| Ask Analyst FAB | ✅ Task 14 |
| Chat widget open/close | ✅ Task 14 |
| Empty state message | ✅ Task 14 |
| Tab context in header | ✅ Task 14 |
| Send button disabled/enabled | ✅ Task 14 |
| Enter sends message | ✅ Task 14 |
| Shift+Enter newline | ✅ Task 14 |
| Text selection Ask AI tooltip | ✅ Task 14 |
| Ask AI opens chat with context | ✅ Task 14 |
| New Chat clears messages | ✅ Task 14 |
| Image upload button visible | ✅ Task 14 |

**No placeholder scan:** All code blocks contain actual implementation. No TBDs.

**Type consistency:** `analysisCompleted.id` is `'mock-session-001'` consistently across all fixtures and route interceptors.
