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
