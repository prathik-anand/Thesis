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
    const agents = [
      'TECHNICAL AGENT', 'FUNDAMENTAL AGENT', 'SECTOR AGENT',
      'MANAGEMENT AGENT', 'QUANT AGENT', 'RISK AGENT', 'PORTFOLIO MANAGER',
    ];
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
    await page.route('**/api/v1/history/**', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/tickers', route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/chat/**', route => route.fulfill({ json: [] }));

    await page.getByRole('button', { name: 'Launch App →' }).click();

    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Thesis' })).toBeVisible();
  });
});
