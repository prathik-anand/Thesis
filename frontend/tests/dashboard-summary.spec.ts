import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Summary Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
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

  test('Risk Level card shows downside probability', async ({ page }) => {
    await expect(page.getByText('30% Downside Prob')).toBeVisible();
  });

  test('Quant Score card shows valuation and growth scores', async ({ page }) => {
    await expect(page.getByText(/Val: 7\/10/)).toBeVisible();
    await expect(page.getByText(/Grow: 8\/10/)).toBeVisible();
  });
});
