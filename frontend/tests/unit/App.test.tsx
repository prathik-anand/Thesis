import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../src/mocks/server';
import App from '../../src/App';
import { mockHistory, mockAnalysisCompleted } from '../../src/mocks/fixtures';
import { API_BASE_URL } from '../../src/api';

// Mock heavy sub-components
vi.mock('../../src/components/Dashboard', () => ({
  default: ({ sessionId, onBack }: { sessionId: string; onBack: () => void }) => (
    <div data-testid="dashboard" data-session={sessionId}>
      <button onClick={onBack}>Back</button>
    </div>
  ),
}));

vi.mock('../../src/components/Search', () => ({
  default: ({ onSearch, loading }: { onSearch: (t: string) => void; loading: boolean }) => (
    <div data-testid="search" data-loading={String(loading)}>
      <button onClick={() => onSearch('AAPL')}>Search AAPL</button>
    </div>
  ),
}));

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('landing page', () => {
    it('shows LandingPage initially', () => {
      render(<App />);
      expect(screen.getByText(/Launch App/i)).toBeInTheDocument();
    });

    it('does not show search or dashboard initially', () => {
      render(<App />);
      expect(screen.queryByTestId('search')).not.toBeInTheDocument();
      expect(screen.queryByTestId('dashboard')).not.toBeInTheDocument();
    });
  });

  describe('launching the app', () => {
    it('shows search view after clicking "Launch App"', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => expect(screen.getByTestId('search')).toBeInTheDocument());
    });

    it('hides landing page after launching', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      expect(screen.queryByText(/The Hedge Fund/i)).not.toBeInTheDocument();
    });

    it('shows sidebar with Thesis logo after launching', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => expect(screen.getByText('Thesis')).toBeInTheDocument());
    });
  });

  describe('user session ID', () => {
    it('creates and stores user session ID in localStorage on first load', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      const stored = localStorage.getItem('thesis_user_id');
      expect(stored).not.toBeNull();
      expect(typeof stored).toBe('string');
      expect(stored!.length).toBeGreaterThan(0);
    });

    it('reuses existing user session ID from localStorage', async () => {
      const existingId = 'existing-user-id-123';
      localStorage.setItem('thesis_user_id', existingId);
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      expect(localStorage.getItem('thesis_user_id')).toBe(existingId);
    });
  });

  describe('history loading', () => {
    it('loads user history on mount after launch', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => {
        expect(screen.getByText('AAPL')).toBeInTheDocument();
      });
    });

    it('shows history items with ticker symbols', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => {
        expect(screen.getByText('AAPL')).toBeInTheDocument();
        expect(screen.getByText('ENRN')).toBeInTheDocument();
        expect(screen.getByText('TSLA')).toBeInTheDocument();
      });
    });

    it('shows status badges on history items', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => {
        expect(screen.getByText('completed')).toBeInTheDocument();
        expect(screen.getByText('failed')).toBeInTheDocument();
        expect(screen.getByText('processing')).toBeInTheDocument();
      });
    });

    it('shows history loading indicator while fetching', async () => {
      // Delay the history response
      server.use(
        http.get(`${API_BASE_URL}/history/:userId`, async () => {
          await new Promise(r => setTimeout(r, 500));
          return HttpResponse.json(mockHistory);
        }),
      );
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      expect(screen.getByText(/Loading/i)).toBeInTheDocument();
    });

    it('shows "No past reports." when history is empty', async () => {
      server.use(
        http.get(`${API_BASE_URL}/history/:userId`, () => HttpResponse.json([])),
      );
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => expect(screen.getByText(/No past reports/i)).toBeInTheDocument());
    });
  });

  describe('search and analysis flow', () => {
    it('shows Dashboard after triggering a search', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      await waitFor(() => expect(screen.getByTestId('dashboard')).toBeInTheDocument());
    });

    it('passes the returned session ID to Dashboard', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      await waitFor(() => {
        const dashboard = screen.getByTestId('dashboard');
        expect(dashboard.getAttribute('data-session')).toBe('session-abc-123');
      });
    });

    it('shows Search in loading state while analysis is being triggered', async () => {
      // Slow down the trigger response
      server.use(
        http.post(`${API_BASE_URL}/analysis`, async () => {
          await new Promise(r => setTimeout(r, 500));
          return HttpResponse.json({ id: 'slow-session' });
        }),
      );
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      expect(screen.getByTestId('search').getAttribute('data-loading')).toBe('true');
    });

    it('shows alert when analysis trigger fails', async () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      server.use(
        http.post(`${API_BASE_URL}/analysis`, () =>
          HttpResponse.json({ detail: 'Error' }, { status: 500 }),
        ),
      );
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      await waitFor(() => expect(alertSpy).toHaveBeenCalled());
      alertSpy.mockRestore();
    });
  });

  describe('back navigation', () => {
    it('clicking back from Dashboard returns to Search view', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      await waitFor(() => screen.getByTestId('dashboard'));
      await userEvent.click(screen.getByText('Back'));
      await waitFor(() => expect(screen.getByTestId('search')).toBeInTheDocument());
    });

    it('refreshes history after clicking back', async () => {
      let historyCallCount = 0;
      server.use(
        http.get(`${API_BASE_URL}/history/:userId`, () => {
          historyCallCount++;
          return HttpResponse.json(mockHistory);
        }),
      );
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      const countAfterLaunch = historyCallCount;
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      await waitFor(() => screen.getByTestId('dashboard'));
      await userEvent.click(screen.getByText('Back'));
      await waitFor(() => expect(historyCallCount).toBeGreaterThan(countAfterLaunch));
    });
  });

  describe('history sidebar interaction', () => {
    it('clicking a history item loads the corresponding Dashboard', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByText('AAPL'));
      await userEvent.click(screen.getByText('AAPL'));
      await waitFor(() => {
        const dashboard = screen.getByTestId('dashboard');
        expect(dashboard.getAttribute('data-session')).toBe('session-abc-123');
      });
    });

    it('active history item has highlighted style', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      await waitFor(() => screen.getByTestId('dashboard'));

      // The active item button should have accent styling
      const historyButtons = screen.getAllByRole('button');
      const aaplButtons = historyButtons.filter(b => b.textContent?.includes('AAPL'));
      const activeBtn = aaplButtons.find(b => b.className.includes('accent') || b.className.includes('border-accent'));
      expect(activeBtn).toBeDefined();
    });

    it('clicking Thesis logo navigates back to search', async () => {
      render(<App />);
      await userEvent.click(screen.getByText(/Launch App/i));
      await waitFor(() => screen.getByTestId('search'));
      await userEvent.click(screen.getByText(/Search AAPL/i));
      await waitFor(() => screen.getByTestId('dashboard'));

      // Click the sidebar logo
      const logoEl = screen.getByText('Thesis');
      await userEvent.click(logoEl);
      await waitFor(() => expect(screen.getByTestId('search')).toBeInTheDocument());
    });
  });
});
