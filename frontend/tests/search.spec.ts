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
    await page.route('**/api/v1/tickers', route =>
      route.fulfill({
        json: [
          { ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology', exchange: 'NASDAQ' },
          { ticker: 'AAPLX', company_name: 'Apple Fund', sector: 'Finance', exchange: 'NYSE' },
        ],
      })
    );
    // Clear localStorage ticker cache so the component fetches fresh data
    await page.evaluate(() => localStorage.removeItem('thesis_tickers'));
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('aapl');

    await expect(page.getByText('Apple Inc.')).toBeVisible();
    await expect(page.getByText('NASDAQ')).toBeVisible();
  });

  test('selecting an autocomplete item dismisses the dropdown', async ({ page }) => {
    await page.route('**/api/v1/tickers', route =>
      route.fulfill({
        json: [{ ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology', exchange: 'NASDAQ' }],
      })
    );
    await page.evaluate(() => localStorage.removeItem('thesis_tickers'));
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('aapl');
    await page.getByText('Apple Inc.').click();

    // Selecting a suggestion calls onSearch() which navigates away from the search view
    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).not.toBeVisible();
  });

  test('autocomplete closes when clicking outside', async ({ page }) => {
    await page.route('**/api/v1/tickers', route =>
      route.fulfill({
        json: [{ ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology', exchange: 'NASDAQ' }],
      })
    );
    await page.evaluate(() => localStorage.removeItem('thesis_tickers'));
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('aapl');
    await expect(page.getByText('Apple Inc.')).toBeVisible();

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

  test('shows loading state on Analyze button while submitting', async ({ page }) => {
    await page.route('**/api/v1/analysis', async route => {
      await new Promise(r => setTimeout(r, 500));
      await route.fulfill({ json: { id: 'mock-session-001' } });
    });

    await page.getByRole('textbox', { name: /Search Ticker/i }).fill('NVDA');
    await page.getByRole('button', { name: 'Analyze', exact: true }).click();

    // Button switches to spinner icon and becomes disabled while request is in-flight
    await expect(page.locator('.animate-spin').first()).toBeVisible();
  });
});
