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

  test('shows panel confidence', async ({ page }) => {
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
