import type { Page } from '@playwright/test';
import { analysisCompleted } from '../fixtures/analysis-completed';
import { historyEmpty } from '../fixtures/history';

type MockOverrides = {
  history?: object[];
  analysisPost?: { id: string };
  analysisGet?: { id: string; [key: string]: unknown };
};

export async function setupMockApi(page: Page, overrides: MockOverrides = {}) {
  const historyData = overrides.history ?? historyEmpty;
  const analysisPostData = overrides.analysisPost ?? { id: analysisCompleted.id };
  const analysisGetData = overrides.analysisGet ?? analysisCompleted;

  await page.route('**/api/v1/history/**', route =>
    route.fulfill({ json: historyData })
  );

  await page.route('**/api/v1/tickers', route =>
    route.fulfill({ json: [] })
  );

  await page.route('**/api/v1/analysis', async route => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ json: analysisPostData });
    } else {
      await route.continue();
    }
  });

  await page.route(`**/api/v1/analysis/${analysisGetData.id}`, route =>
    route.fulfill({ json: analysisGetData })
  );

  await page.route('**/api/v1/chat/**', route =>
    route.fulfill({ json: [] })
  );
}

export async function launchApp(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Launch App →' }).click();
}

export async function launchAndAnalyze(page: Page, overrides: MockOverrides = {}) {
  await setupMockApi(page, overrides);
  await launchApp(page);
  await page.getByRole('button', { name: 'AAPL' }).click();
  await page.waitForSelector('h1');
}
