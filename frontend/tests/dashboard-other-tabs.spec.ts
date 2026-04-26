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
    await expect(page.getByText('7/10').first()).toBeVisible();
    await expect(page.getByText('8/10').first()).toBeVisible();
    await expect(page.getByText('9/10').first()).toBeVisible();
  });

  test('shows score labels', async ({ page }) => {
    await expect(page.getByText('Valuation').first()).toBeVisible();
    await expect(page.getByText('Growth').first()).toBeVisible();
    await expect(page.getByText('Health').first()).toBeVisible();
  });

  test('shows quant summary text', async ({ page }) => {
    await expect(page.getByText('Quant model rates AAPL highly')).toBeVisible();
  });

  test('shows Key Data section with metrics', async ({ page }) => {
    await expect(page.getByText('Key Data')).toBeVisible();
    await expect(page.getByText('$210')).toBeVisible();
  });
});
