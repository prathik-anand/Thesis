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
    await expect(page.locator('aside').getByText('FAIL').first()).toBeVisible();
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
    await expect(page.getByText('BUY').first()).toBeVisible();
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
    await expect(page.getByText('BUY').first()).toBeVisible();
    await expect(page.getByText('Confidence: 82%')).toBeVisible();
  });
});
