import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Risk Tab', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Risk' }).click();
  });

  test('shows Risk Assessment heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Risk Assessment' })).toBeVisible();
  });

  test('shows bear probability badge', async ({ page }) => {
    await expect(page.getByText('Bear Probability: 30%')).toBeVisible();
  });

  test('shows Worst Case Scenario section', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Worst Case Scenario' })).toBeVisible();
    await expect(page.getByText('China market restrictions')).toBeVisible();
  });

  test('shows all Downside Risks', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Downside Risks' })).toBeVisible();
    await expect(page.getByText('China regulatory risk')).toBeVisible();
    await expect(page.getByText('Consumer spending slowdown')).toBeVisible();
    await expect(page.getByText('Valuation compression')).toBeVisible();
  });

  test('shows Macro Threats section', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Macro Threats' })).toBeVisible();
    await expect(page.getByText('Rising interest rates')).toBeVisible();
    await expect(page.getByText('USD strength impacting revenues')).toBeVisible();
  });

  test('shows Forensic Analysis section', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Forensic Analysis' })).toBeVisible();
    await expect(page.getByText('No material accounting irregularities')).toBeVisible();
  });

  test('high bear probability displays correct percentage', async ({ page }) => {
    const highRiskData = {
      ...analysisCompleted,
      report: {
        ...analysisCompleted.report,
        detailed_breakdown: {
          ...analysisCompleted.report.detailed_breakdown,
          risk: { ...analysisCompleted.report.detailed_breakdown.risk, bear_case_probability: 75 },
        },
      },
    };
    await page.route(`**/api/v1/analysis/${analysisCompleted.id}`, route =>
      route.fulfill({ json: highRiskData })
    );
    await page.reload();
    await page.getByRole('button', { name: 'Launch App →' }).click();
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
    await page.getByRole('button', { name: 'Risk' }).click();

    await expect(page.getByText('Bear Probability: 75%')).toBeVisible();
  });
});
