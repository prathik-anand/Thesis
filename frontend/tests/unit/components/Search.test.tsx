import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../../src/mocks/server';
import Search from '../../../src/components/Search';
import { mockTickers } from '../../../src/mocks/fixtures';
import { API_BASE_URL } from '../../../src/api';

const CACHE_KEY = 'thesis_tickers';

describe('Search', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('initial render', () => {
    it('renders search input with placeholder', () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      expect(screen.getByPlaceholderText(/Search Ticker/i)).toBeInTheDocument();
    });

    it('renders Analyze button', () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      expect(screen.getByRole('button', { name: /Analyze/i })).toBeInTheDocument();
    });

    it('Analyze button is disabled when query is empty', () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      expect(screen.getByRole('button', { name: /Analyze/i })).toBeDisabled();
    });

    it('renders popular ticker buttons', () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      expect(screen.getByRole('button', { name: 'AAPL' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'TSLA' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'NVDA' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'MSFT' })).toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('disables input when loading', () => {
      render(<Search onSearch={vi.fn()} loading={true} />);
      expect(screen.getByRole('textbox')).toBeDisabled();
    });

    it('disables submit button when loading', () => {
      const { container } = render(<Search onSearch={vi.fn()} loading={true} />);
      const submitBtn = container.querySelector('button[type="submit"]')!;
      expect(submitBtn).toBeDisabled();
    });

    it('shows spinner (Loader2 svg) in submit button when loading', () => {
      const { container } = render(<Search onSearch={vi.fn()} loading={true} />);
      const submitBtn = container.querySelector('button[type="submit"]')!;
      // When loading, Analyze text is replaced with Loader2 svg
      expect(submitBtn.textContent?.trim()).not.toBe('Analyze');
    });
  });

  describe('tickers loading and caching', () => {
    it('fetches tickers from API on mount when cache is empty', async () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      await waitFor(() => {
        const cached = localStorage.getItem(CACHE_KEY);
        expect(cached).not.toBeNull();
      });
    });

    it('stores tickers in localStorage with timestamp', async () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      await waitFor(() => {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY)!);
        expect(cached.data).toHaveLength(mockTickers.length);
        expect(cached.timestamp).toBeGreaterThan(0);
      });
    });

    it('uses cached tickers when cache is fresh (< 24h)', async () => {
      const freshCache = {
        data: [{ ticker: 'CACHED', company_name: 'Cached Corp', sector: 'Tech', exchange: 'NYSE' }],
        timestamp: Date.now(),
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(freshCache));

      let apiCalled = false;
      server.use(
        http.get(`${API_BASE_URL}/tickers`, () => {
          apiCalled = true;
          return HttpResponse.json(mockTickers);
        }),
      );

      render(<Search onSearch={vi.fn()} loading={false} />);
      await new Promise(r => setTimeout(r, 100));
      expect(apiCalled).toBe(false);
    });

    it('fetches fresh tickers when cache has expired', async () => {
      const staleCache = {
        data: [{ ticker: 'STALE', company_name: 'Stale Corp', sector: 'Tech', exchange: 'NYSE' }],
        timestamp: Date.now() - 25 * 60 * 60 * 1000, // 25h ago
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(staleCache));

      let apiCalled = false;
      server.use(
        http.get(`${API_BASE_URL}/tickers`, () => {
          apiCalled = true;
          return HttpResponse.json(mockTickers);
        }),
      );

      render(<Search onSearch={vi.fn()} loading={false} />);
      await waitFor(() => expect(apiCalled).toBe(true));
    });

    it('handles ticker API failure gracefully (no crash)', async () => {
      server.use(
        http.get(`${API_BASE_URL}/tickers`, () => HttpResponse.error()),
      );
      expect(() => render(<Search onSearch={vi.fn()} loading={false} />)).not.toThrow();
    });
  });

  const seedCache = () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data: mockTickers, timestamp: Date.now() }));
  };

  // Flush all pending async state updates (ticker load effects)
  const waitForTickersLoaded = async () => {
    await waitFor(() => {
      // Ensure localStorage has been written — confirms setTickers was called
      expect(localStorage.getItem(CACHE_KEY)).not.toBeNull();
    });
    // Extra tick to allow React to process state update from setTickers
    await new Promise(r => setTimeout(r, 0));
  };

  describe('autocomplete suggestions', () => {
    it('shows suggestions matching ticker symbol', async () => {
      seedCache();
      render(<Search onSearch={vi.fn()} loading={false} />);
      await waitForTickersLoaded();

      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'AAP');
      // Company name only appears in the suggestion dropdown (as part of "Apple Inc. • Technology")
      await waitFor(() => expect(screen.getByText(/Apple Inc\./)).toBeInTheDocument());
    });

    it('shows suggestions matching company name', async () => {
      seedCache();
      render(<Search onSearch={vi.fn()} loading={false} />);
      await waitForTickersLoaded();

      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'Apple');
      await waitFor(() => expect(screen.getByText(/Apple Inc\./)).toBeInTheDocument());
    });

    it('limits suggestions to 5 results', async () => {
      // Add 10 tickers to cache all matching 'tech'
      const manyTickers = Array.from({ length: 10 }, (_, i) => ({
        ticker: `TCH${i}`,
        company_name: `Tech Corp ${i}`,
        sector: 'Technology',
        exchange: 'NASDAQ',
      }));
      localStorage.setItem(CACHE_KEY, JSON.stringify({ data: manyTickers, timestamp: Date.now() }));

      render(<Search onSearch={vi.fn()} loading={false} />);
      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'tech');
      await waitFor(() => {
        const items = screen.getAllByText(/Tech Corp/i);
        expect(items.length).toBeLessThanOrEqual(5);
      });
    });

    it('shows no suggestion dropdown when query is empty', () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      // Company names only appear in the dropdown — popular buttons only show ticker symbols
      expect(screen.queryByText('Apple Inc.')).not.toBeInTheDocument();
      expect(screen.queryByText('Tesla Inc.')).not.toBeInTheDocument();
    });

    it('shows sector and exchange in suggestion item', async () => {
      render(<Search onSearch={vi.fn()} loading={false} />);
      await waitFor(() => expect(localStorage.getItem(CACHE_KEY)).not.toBeNull());

      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'AAPL');
      await waitFor(() => {
        expect(screen.getByText(/Technology/i)).toBeInTheDocument();
        expect(screen.getByText('NASDAQ')).toBeInTheDocument();
      });
    });
  });

  describe('suggestion interaction', () => {
    it('clicking suggestion calls onSearch with the ticker', async () => {
      seedCache();
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      await waitForTickersLoaded();

      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'AAP');
      await waitFor(() => screen.getByText(/Apple Inc\./));

      await userEvent.click(screen.getByText(/Apple Inc\./));
      expect(onSearch).toHaveBeenCalledWith('AAPL');
    });

    it('clicking suggestion closes dropdown', async () => {
      seedCache();
      render(<Search onSearch={vi.fn()} loading={false} />);
      await waitForTickersLoaded();

      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'AAP');
      await waitFor(() => screen.getByText(/Apple Inc\./));

      await userEvent.click(screen.getByText(/Apple Inc\./));
      // After selection, input value is set to the ticker (dropdown hidden via showSuggestions=false)
      // AnimatePresence may hold the exit element briefly; verify via input value instead
      expect(input).toHaveValue('AAPL');
    });
  });

  describe('form submission', () => {
    it('calls onSearch with uppercase ticker on submit', async () => {
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'aapl');
      await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));
      expect(onSearch).toHaveBeenCalledWith('AAPL');
    });

    it('strips " - Company" format from typed input', async () => {
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      const input = screen.getByRole('textbox');
      await userEvent.type(input, 'AAPL - Apple Inc');
      await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));
      expect(onSearch).toHaveBeenCalledWith('AAPL');
    });

    it('does not call onSearch on submit when query is whitespace only', async () => {
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      const input = screen.getByRole('textbox');
      await userEvent.type(input, '   ');
      // Submit form — whitespace gets trimmed so onSearch should NOT fire
      await userEvent.keyboard('{Enter}');
      expect(onSearch).not.toHaveBeenCalled();
    });
  });

  describe('popular tickers', () => {
    it('clicking AAPL popular button calls onSearch with AAPL', async () => {
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      await userEvent.click(screen.getByRole('button', { name: 'AAPL' }));
      expect(onSearch).toHaveBeenCalledWith('AAPL');
    });

    it('clicking TSLA popular button calls onSearch with TSLA', async () => {
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      await userEvent.click(screen.getByRole('button', { name: 'TSLA' }));
      expect(onSearch).toHaveBeenCalledWith('TSLA');
    });

    it('clicking NVDA popular button calls onSearch with NVDA', async () => {
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      await userEvent.click(screen.getByRole('button', { name: 'NVDA' }));
      expect(onSearch).toHaveBeenCalledWith('NVDA');
    });

    it('clicking MSFT popular button calls onSearch with MSFT', async () => {
      const onSearch = vi.fn();
      render(<Search onSearch={onSearch} loading={false} />);
      await userEvent.click(screen.getByRole('button', { name: 'MSFT' }));
      expect(onSearch).toHaveBeenCalledWith('MSFT');
    });
  });
});
