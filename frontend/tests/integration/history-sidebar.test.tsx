import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../src/mocks/server';
import App from '../../src/App';
import { mockHistory, mockAnalysisCompleted } from '../../src/mocks/fixtures';
import { API_BASE_URL } from '../../src/api';

vi.mock('../../src/components/ChatWidget', () => ({
  ChatWidget: () => null,
}));

async function launchApp() {
  await userEvent.click(screen.getByText(/Launch App/i));
  await waitFor(() => screen.getByPlaceholderText(/Search Ticker/i));
}

// History sidebar buttons have extra text (status + date); popular buttons don't
function getHistoryButton(ticker: string) {
  return screen.getAllByRole('button').find(b =>
    b.textContent?.includes(ticker) &&
    (b.textContent?.includes('completed') || b.textContent?.includes('failed') || b.textContent?.includes('processing')),
  );
}

describe('Integration: History sidebar', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('history loading', () => {
    it('loads and displays history items after app launch', async () => {
      render(<App />);
      await launchApp();
      await waitFor(() => {
        // AAPL and TSLA also appear in Search popular buttons; use history-specific helper
        expect(getHistoryButton('AAPL')).toBeDefined();
        expect(screen.getByText('ENRN')).toBeInTheDocument(); // unique to history
        expect(getHistoryButton('TSLA')).toBeDefined();
      });
    });

    it('shows "History" section label', async () => {
      render(<App />);
      await launchApp();
      await waitFor(() => expect(screen.getByText('History')).toBeInTheDocument());
    });

    it('shows loading state while history is fetching', async () => {
      server.use(
        http.get(`${API_BASE_URL}/history/:userId`, async () => {
          await new Promise(r => setTimeout(r, 300));
          return HttpResponse.json(mockHistory);
        }),
      );
      render(<App />);
      await launchApp();
      expect(screen.getByText(/Loading/i)).toBeInTheDocument();
    });

    it('shows "No past reports." when history API returns empty array', async () => {
      server.use(
        http.get(`${API_BASE_URL}/history/:userId`, () => HttpResponse.json([])),
      );
      render(<App />);
      await launchApp();
      await waitFor(() => expect(screen.getByText(/No past reports/i)).toBeInTheDocument());
    });

    it('handles history API failure without crashing', async () => {
      server.use(
        http.get(`${API_BASE_URL}/history/:userId`, () => HttpResponse.error()),
      );
      expect(() => render(<App />)).not.toThrow();
    });
  });

  describe('status badges', () => {
    it('renders bull-toned "completed" badge', async () => {
      render(<App />);
      await launchApp();
      await waitFor(() => {
        const badge = screen.getByText('completed');
        expect(badge.className).toMatch(/bull/);
      });
    });

    it('renders bear-toned "failed" badge', async () => {
      render(<App />);
      await launchApp();
      await waitFor(() => {
        const badge = screen.getByText('failed');
        expect(badge.className).toMatch(/bear/);
      });
    });

    it('renders warn-toned "processing" badge', async () => {
      render(<App />);
      await launchApp();
      await waitFor(() => {
        const badge = screen.getByText('processing');
        expect(badge.className).toMatch(/warn/);
      });
    });
  });

  describe('navigation via history', () => {
    it('clicking AAPL history item loads the dashboard', async () => {
      render(<App />);
      await launchApp();
      await waitFor(() => expect(getHistoryButton('AAPL')).toBeDefined());
      await userEvent.click(getHistoryButton('AAPL')!);
      await waitFor(() => expect(screen.getAllByText('BUY').length).toBeGreaterThanOrEqual(1));
    });

    it('dashboard loads the session ID from the history item', async () => {
      let requestedId: string | undefined;
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, ({ params }) => {
          requestedId = params.id as string;
          return HttpResponse.json({ ...mockAnalysisCompleted, id: params.id as string });
        }),
      );
      render(<App />);
      await launchApp();
      await waitFor(() => expect(getHistoryButton('AAPL')).toBeDefined());
      await userEvent.click(getHistoryButton('AAPL')!);
      await waitFor(() => expect(requestedId).toBe('session-abc-123'));
    });

    it('active history item is visually highlighted', async () => {
      render(<App />);
      await launchApp();
      await waitFor(() => expect(getHistoryButton('AAPL')).toBeDefined());
      await userEvent.click(getHistoryButton('AAPL')!);

      await waitFor(() => {
        const aaplBtn = screen.getAllByRole('button').find(
          b => b.textContent?.includes('AAPL') && (
            b.className.includes('accent') || b.className.includes('border-accent')
          ),
        );
        expect(aaplBtn).toBeDefined();
      });
    });

    it('switching between history items updates the dashboard', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, ({ params }) =>
          HttpResponse.json({ ...mockAnalysisCompleted, id: params.id as string, ticker: params.id === 'session-abc-123' ? 'AAPL' : 'TSLA' }),
        ),
      );

      render(<App />);
      await launchApp();
      await waitFor(() => screen.getAllByText('AAPL'));

      // Click first item (AAPL history button)
      const aaplBtn = getHistoryButton('AAPL');
      await userEvent.click(aaplBtn!);
      await waitFor(() => expect(screen.getAllByText('BUY').length).toBeGreaterThanOrEqual(1));

      // Click second item (TSLA history button)
      const tslaBtn = getHistoryButton('TSLA');
      if (tslaBtn) {
        await userEvent.click(tslaBtn);
        await waitFor(() =>
          expect(screen.getAllByText(/^(BUY|SELL|HOLD)$/).length).toBeGreaterThanOrEqual(1),
        );
      }
    });
  });

  describe('history refresh', () => {
    it('history is refreshed after a new analysis is triggered', async () => {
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

    it('history is refreshed after back navigation', async () => {
      let historyCallCount = 0;
      server.use(
        http.get(`${API_BASE_URL}/history/:userId`, () => {
          historyCallCount++;
          return HttpResponse.json(mockHistory);
        }),
      );

      render(<App />);
      await launchApp();

      await waitFor(() => expect(getHistoryButton('AAPL')).toBeDefined());
      await userEvent.click(getHistoryButton('AAPL')!);
      await waitFor(() => screen.getAllByText('BUY'));

      const countBeforeBack = historyCallCount;
      await userEvent.click(screen.getByText(/Analyze Another/i));

      await waitFor(() => expect(historyCallCount).toBeGreaterThan(countBeforeBack));
    });
  });
});
