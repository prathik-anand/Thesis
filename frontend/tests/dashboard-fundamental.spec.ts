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

  test('shows Quality Profile section', async ({ page }) => {
    await expect(page.getByText('Quality Profile')).toBeVisible();
  });

  test('shows financial health, growth, valuation status labels', async ({ page }) => {
    await expect(page.getByText('Strong').first()).toBeVisible();
    await expect(page.getByText('Accelerating').first()).toBeVisible();
    await expect(page.getByText('Fair')).toBeVisible();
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
