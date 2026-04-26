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
    await expect(page.getByText('Go Back')).toBeVisible();
  });

  test('"Go Back" returns to search view', async ({ page }) => {
    await page.getByText('Go Back').click();
    await expect(page.getByRole('textbox', { name: /Search Ticker/i })).toBeVisible();
  });

  test('shows error logs', async ({ page }) => {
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

  test('shows live LogViewer section', async ({ page }) => {
    await expect(page.getByText('Reasoning Engine')).toBeVisible();
  });

  test('does not show dashboard tabs while processing', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Summary' })).not.toBeVisible();
  });
});
