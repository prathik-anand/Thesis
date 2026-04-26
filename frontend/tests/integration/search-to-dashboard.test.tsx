import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../src/mocks/server';
import App from '../../src/App';
import {
  mockAnalysisCompleted,
  mockAnalysisProcessing,
  mockHistory,
} from '../../src/mocks/fixtures';
import { API_BASE_URL } from '../../src/api';

// Mock ChatWidget — has complex SSE logic irrelevant to this integration flow
vi.mock('../../src/components/ChatWidget', () => ({
  ChatWidget: () => <div data-testid="chat-widget" />,
}));

async function launchApp() {
  await userEvent.click(screen.getByText(/Launch App/i));
  await waitFor(() => screen.getByPlaceholderText(/Search Ticker/i));
}

// History sidebar buttons include status text; popular buttons don't
function getHistoryButton(ticker: string) {
  return screen.getAllByRole('button').find(b =>
    b.textContent?.includes(ticker) &&
    (b.textContent?.includes('completed') || b.textContent?.includes('failed') || b.textContent?.includes('processing')),
  );
}

describe('Integration: Search → Dashboard flow', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('full flow: type ticker, select suggestion, analysis created, dashboard renders', async () => {
    render(<App />);
    await launchApp();

    // Wait for tickers to load
    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'AAPL');

    // Select from autocomplete (span text is "Apple Inc. • Technology")
    await waitFor(() => screen.getByText(/Apple Inc\./));
    await userEvent.click(screen.getByText(/Apple Inc\./));

    // API creates analysis and dashboard loads
    await waitFor(() => expect(screen.getAllByText('AAPL').length).toBeGreaterThanOrEqual(1), { timeout: 3000 });
    await waitFor(() => expect(screen.getAllByText('BUY').length).toBeGreaterThanOrEqual(1));
  });

  it('full flow: manually type ticker, submit form, dashboard renders', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'MSFT');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => expect(screen.getAllByText(/^(BUY|SELL|HOLD)$/).length).toBeGreaterThanOrEqual(1), { timeout: 3000 });
  });

  it('full flow: click popular TSLA button, dashboard renders', async () => {
    render(<App />);
    await launchApp();

    await userEvent.click(screen.getByRole('button', { name: 'TSLA' }));

    await waitFor(() => expect(screen.getAllByText('AAPL').length).toBeGreaterThanOrEqual(1), { timeout: 3000 });
  });

  it('analysis transitions from processing to completed', async () => {
    let callCount = 0;
    server.use(
      http.get(`${API_BASE_URL}/analysis/:id`, () => {
        callCount++;
        // First 2 calls: processing; then completed
        const data = callCount <= 2 ? mockAnalysisProcessing : mockAnalysisCompleted;
        return HttpResponse.json(data);
      }),
    );

    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'AAPL');
    await waitFor(() => screen.getByText(/Apple Inc\./));
    await userEvent.click(screen.getByText(/Apple Inc\./));

    // Should show loading spinner first
    await waitFor(() =>
      expect(screen.getByText(/Running Multi-Agent Analysis/i)).toBeInTheDocument(),
    );

    // Wait for polling to flip to completed (polls every 3s; 2 processing calls = ~6s real time)
    await waitFor(() => expect(screen.getAllByText('BUY').length).toBeGreaterThanOrEqual(1), { timeout: 10000 });
  }, 15000);

  it('shows error alert when analysis trigger returns 500', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    server.use(
      http.post(`${API_BASE_URL}/analysis`, () =>
        HttpResponse.json({ detail: 'Service Unavailable' }, { status: 500 }),
      ),
    );

    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'AAPL');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith(
      expect.stringContaining('Failed to start analysis'),
    ));
    alertSpy.mockRestore();
  });

  it('clicking history item from sidebar loads existing dashboard', async () => {
    render(<App />);
    await launchApp();

    await waitFor(() => expect(getHistoryButton('AAPL')).toBeDefined());
    await userEvent.click(getHistoryButton('AAPL')!);

    await waitFor(() => expect(screen.getAllByText('BUY').length).toBeGreaterThanOrEqual(1));
  });

  it('back button from dashboard returns to search input', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'AAPL');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => screen.getAllByText('BUY'));
    await userEvent.click(screen.getAllByText(/Analyze Another/i)[0]);

    await waitFor(() =>
      expect(screen.getByPlaceholderText(/Search Ticker/i)).toBeInTheDocument(),
    );
  });

  it('history refreshes after completing a search', async () => {
    let historyCallCount = 0;
    server.use(
      http.get(`${API_BASE_URL}/history/:userId`, () => {
        historyCallCount++;
        return HttpResponse.json(mockHistory);
      }),
    );

    render(<App />);
    await launchApp();
    const countAfterLaunch = historyCallCount;

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'AAPL');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => expect(historyCallCount).toBeGreaterThan(countAfterLaunch));
  });
});
