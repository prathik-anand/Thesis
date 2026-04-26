import { test, expect } from '@playwright/test';
import { setupMockApi, launchApp } from './helpers/mock-api';
import { analysisCompleted } from './fixtures/analysis-completed';

test.describe('Chat Widget', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page, { analysisGet: analysisCompleted });
    await launchApp(page);
    await page.getByRole('button', { name: 'AAPL' }).click();
    await page.waitForSelector('h1:has-text("AAPL")');
  });

  test('shows "Ask Analyst" FAB button', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Ask Analyst' })).toBeVisible();
  });

  test('clicking Ask Analyst opens chat widget', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByText('AI Analyst Team')).toBeVisible();
    await expect(page.getByPlaceholder('Ask clarify questions about the report...')).toBeVisible();
  });

  test('chat widget shows empty state when no messages', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByText('How can I help you today?')).toBeVisible();
  });

  test('chat widget header reflects active tab context', async ({ page }) => {
    await page.getByRole('button', { name: 'Technical' }).click();
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByText(/Context: technical/i)).toBeVisible();
  });

  test('close button dismisses the chat widget', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByText('AI Analyst Team')).toBeVisible();

    // Close button is the last button in the header row (before the body/footer)
    await page.locator('#chat-widget-container > div').first().getByRole('button').last().click();

    await expect(page.getByText('AI Analyst Team')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Ask Analyst' })).toBeVisible();
  });

  test('send button is disabled when input is empty', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    const sendBtn = page.locator('#chat-widget-container button[disabled]').last();
    await expect(sendBtn).toBeDisabled();
  });

  test('typing a message enables send button', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await page.getByPlaceholder('Ask clarify questions about the report...').fill('What is the RSI?');
    // Send button (last button in widget) should now be enabled
    const allBtns = page.locator('#chat-widget-container button');
    const count = await allBtns.count();
    const sendBtn = allBtns.nth(count - 1);
    await expect(sendBtn).toBeEnabled();
  });

  test('pressing Enter sends the message', async ({ page }) => {
    const sentMessages: string[] = [];
    await page.route('**/api/v1/chat/send', async route => {
      const body = JSON.parse(route.request().postData() ?? '{}');
      sentMessages.push(body.message);
      await route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: {"type":"token","content":"RSI is at 58, which is neutral."}\n\n',
      });
    });

    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await page.getByPlaceholder('Ask clarify questions about the report...').fill('What is the RSI?');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);

    expect(sentMessages[0]).toBe('What is the RSI?');
    await expect(page.getByText('What is the RSI?')).toBeVisible();
  });

  test('Shift+Enter adds newline without sending', async ({ page }) => {
    const sentMessages: string[] = [];
    await page.route('**/api/v1/chat/send', async route => {
      sentMessages.push('sent');
      await route.continue();
    });

    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    const input = page.getByPlaceholder('Ask clarify questions about the report...');
    await input.fill('Line one');
    await input.press('Shift+Enter');

    expect(sentMessages).toHaveLength(0);
  });

  test('text selection shows "Ask AI" tooltip', async ({ page }) => {
    await page.getByRole('button', { name: 'Summary' }).click();
    const summaryText = page.getByText('Apple Inc. demonstrates strong fundamentals');

    await summaryText.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    });
    await summaryText.dispatchEvent('mouseup', { clientX: 400, clientY: 300 });

    await expect(page.getByText('Ask AI')).toBeVisible();
  });

  test('"Ask AI" tooltip click opens chat with context indicator', async ({ page }) => {
    await page.getByRole('button', { name: 'Summary' }).click();
    const summaryText = page.getByText('Apple Inc. demonstrates strong fundamentals');

    await summaryText.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
    });
    await summaryText.dispatchEvent('mouseup', { clientX: 400, clientY: 300 });
    await page.getByText('Ask AI').click();

    await expect(page.getByText('AI Analyst Team')).toBeVisible();
    await expect(page.getByText(/Using selected context/i)).toBeVisible();
  });

  test('New Chat button clears conversation', async ({ page }) => {
    await page.route('**/api/v1/chat/send', async route => {
      await route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: {"type":"token","content":"Test response."}\n\n',
      });
    });

    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await page.getByPlaceholder('Ask clarify questions about the report...').fill('Hello');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);

    await page.locator('#chat-widget-container').getByTitle('New Chat').click();

    await expect(page.getByText('How can I help you today?')).toBeVisible();
  });

  test('image upload button is visible', async ({ page }) => {
    await page.getByRole('button', { name: 'Ask Analyst' }).click();
    await expect(page.getByRole('button', { name: /Attach images/i })).toBeVisible();
  });
});
