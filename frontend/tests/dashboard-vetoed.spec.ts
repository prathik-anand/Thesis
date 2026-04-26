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

  test('shows VETOED label and Governance Halt subtitle', async ({ page }) => {
    await expect(page.getByText('VETOED', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Governance Halt')).toBeVisible();
  });

  test('shows VetoBanner with Analysis Vetoed title', async ({ page }) => {
    await expect(page.getByText('Analysis Vetoed')).toBeVisible();
  });

  test('shows governance halt description', async ({ page }) => {
    await expect(page.getByText(/governance gate has halted/i)).toBeVisible();
  });

  test('shows first veto reason metric and value', async ({ page }) => {
    await expect(page.getByText('DEBT_TO_EQUITY')).toBeVisible();
    await expect(page.getByText('8.5')).toBeVisible();
    await expect(page.getByText(/threshold: 3/)).toBeVisible();
    await expect(page.getByText('Dangerously over-leveraged')).toBeVisible();
  });

  test('shows second veto reason', async ({ page }) => {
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
