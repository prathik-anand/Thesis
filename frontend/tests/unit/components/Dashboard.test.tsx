import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../../src/mocks/server';
import Dashboard from '../../../src/components/Dashboard';
import {
  mockAnalysisProcessing,
  mockAnalysisCompleted,
  mockAnalysisFailed,
  mockAnalysisVetoed,
} from '../../../src/mocks/fixtures';
import { API_BASE_URL } from '../../../src/api';

// Mock heavy sub-components to isolate Dashboard logic
vi.mock('../../../src/components/ChatWidget', () => ({
  ChatWidget: () => <div data-testid="chat-widget" />,
}));

vi.mock('../../../src/components/LogViewer', () => ({
  default: ({ isProcessing }: { isProcessing: boolean }) => (
    <div data-testid="log-viewer" data-processing={String(isProcessing)} />
  ),
}));

vi.mock('../../../src/components/VetoBanner', () => ({
  default: ({ ticker, vetoReasons }: { ticker: string; vetoReasons: any[] }) => (
    <div data-testid="veto-banner" data-ticker={ticker} data-reasons={vetoReasons.length} />
  ),
}));

describe('Dashboard', () => {
  describe('processing state', () => {
    it('shows spinner while status is processing', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisProcessing),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() =>
        expect(screen.getByText(/Running Multi-Agent Analysis/i)).toBeInTheDocument(),
      );
    });

    it('shows LogViewer in processing mode', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisProcessing),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => {
        const lv = screen.getByTestId('log-viewer');
        expect(lv).toBeInTheDocument();
        expect(lv.getAttribute('data-processing')).toBe('true');
      });
    });

    it('shows informational waiting text while processing', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisProcessing),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() =>
        expect(screen.getByText(/Please wait while our AI analysts/i)).toBeInTheDocument(),
      );
    });
  });

  describe('failed state', () => {
    it('shows AlertCircle and failure message', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisFailed),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() =>
        expect(screen.getByText(/Analysis Generation Failed/i)).toBeInTheDocument(),
      );
    });

    it('shows "Go Back" link in failed state', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisFailed),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() =>
        expect(screen.getByText(/Go Back/i)).toBeInTheDocument(),
      );
    });

    it('"Go Back" calls onBack', async () => {
      const onBack = vi.fn();
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisFailed),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={onBack} />);
      await waitFor(() => screen.getByText(/Go Back/i));
      await userEvent.click(screen.getByText(/Go Back/i));
      expect(onBack).toHaveBeenCalledTimes(1);
    });
  });

  describe('vetoed state', () => {
    it('shows VETOED header', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisVetoed),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(screen.getByText('VETOED')).toBeInTheDocument());
    });

    it('shows "Governance Halt" label', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisVetoed),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(screen.getByText(/Governance Halt/i)).toBeInTheDocument());
    });

    it('renders VetoBanner with ticker and reasons', async () => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisVetoed),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => {
        const banner = screen.getByTestId('veto-banner');
        expect(banner).toBeInTheDocument();
        expect(banner.getAttribute('data-ticker')).toBe('ENRN');
        expect(banner.getAttribute('data-reasons')).toBe('2');
      });
    });

    it('"← Analyze Another" calls onBack in vetoed state', async () => {
      const onBack = vi.fn();
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisVetoed),
        ),
      );
      render(<Dashboard sessionId="s1" onBack={onBack} />);
      await waitFor(() => screen.getByText(/Analyze Another/i));
      await userEvent.click(screen.getByText(/Analyze Another/i));
      expect(onBack).toHaveBeenCalledTimes(1);
    });
  });

  describe('completed state', () => {
    beforeEach(() => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisCompleted),
        ),
      );
    });

    it('shows ticker name', async () => {
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(screen.getByText('AAPL')).toBeInTheDocument());
    });

    it('shows final signal', async () => {
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(screen.getAllByText('BUY').length).toBeGreaterThanOrEqual(1));
    });

    it('shows confidence percentage', async () => {
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(screen.getByText(/82%/)).toBeInTheDocument());
    });

    it('renders all 8 navigation tabs', async () => {
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Summary/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Technical/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Fundamental/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Sector/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Management/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Quant/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Risk/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Agent Logs/i })).toBeInTheDocument();
      });
    });

    it('shows Executive Summary content by default', async () => {
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() =>
        expect(screen.getByText(/Executive Summary/i)).toBeInTheDocument(),
      );
    });

    it('shows analysis report date', async () => {
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() =>
        expect(screen.getByText(/Analysis Report/i)).toBeInTheDocument(),
      );
    });

    it('"← Analyze Another" calls onBack', async () => {
      const onBack = vi.fn();
      render(<Dashboard sessionId="s1" onBack={onBack} />);
      await waitFor(() => screen.getByText(/Analyze Another/i));
      await userEvent.click(screen.getByText(/Analyze Another/i));
      expect(onBack).toHaveBeenCalledTimes(1);
    });

    describe('tab switching', () => {
      it('switches to Technical tab and shows Technical Analysis', async () => {
        render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
        await waitFor(() => screen.getByRole('button', { name: /Technical/i }));
        await userEvent.click(screen.getByRole('button', { name: /Technical/i }));
        await waitFor(() =>
          expect(screen.getByText(/Technical Analysis/i)).toBeInTheDocument(),
        );
      });

      it('switches to Fundamental tab and shows Fundamental Analysis', async () => {
        render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
        await waitFor(() => screen.getByRole('button', { name: /Fundamental/i }));
        await userEvent.click(screen.getByRole('button', { name: /Fundamental/i }));
        await waitFor(() =>
          expect(screen.getByText(/Fundamental Analysis/i)).toBeInTheDocument(),
        );
      });

      it('switches to Risk tab and shows worst case scenario', async () => {
        render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
        await waitFor(() => screen.getByRole('button', { name: /Risk/i }));
        await userEvent.click(screen.getByRole('button', { name: /Risk/i }));
        await waitFor(() =>
          expect(screen.getByText(/Risk Assessment/i)).toBeInTheDocument(),
        );
      });

      it('switches to Quant tab and shows quantitative scores', async () => {
        render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
        await waitFor(() => screen.getByRole('button', { name: /Quant/i }));
        await userEvent.click(screen.getByRole('button', { name: /Quant/i }));
        await waitFor(() =>
          expect(screen.getByText(/Quantitative Analysis/i)).toBeInTheDocument(),
        );
      });

      it('renders Quant key_metrics cells with verdict-driven colors (array shape)', async () => {
        render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
        await waitFor(() => screen.getByRole('button', { name: /Quant/i }));
        await userEvent.click(screen.getByRole('button', { name: /Quant/i }));

        // From mocks/fixtures.ts: ROE='28%' (good), Debt/Equity='1.7' (bad), P/E='28.5' (neutral)
        const goodCell = await screen.findByTitle('28%');
        expect(goodCell.className).toMatch(/text-bull-emphasis/);

        const badCell = await screen.findByTitle('1.7');
        expect(badCell.className).toMatch(/text-bear-emphasis/);

        const neutralCell = await screen.findByTitle('28.5');
        expect(neutralCell.className).toMatch(/text-ink/);
        expect(neutralCell.className).not.toMatch(/text-(bull|bear)-emphasis/);
      });

      it('switches to Agent Logs tab and shows LogViewer', async () => {
        render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
        await waitFor(() => screen.getByRole('button', { name: /Agent Logs/i }));
        await userEvent.click(screen.getByRole('button', { name: /Agent Logs/i }));
        await waitFor(() =>
          expect(screen.getByTestId('log-viewer')).toBeInTheDocument(),
        );
      });
    });
  });

  describe('polling', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('polls getAnalysisResult every 3 seconds while processing', async () => {
      let callCount = 0;
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () => {
          callCount++;
          return HttpResponse.json(mockAnalysisProcessing);
        }),
      );

      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(callCount).toBe(1));

      act(() => { vi.advanceTimersByTime(3000); });
      await waitFor(() => expect(callCount).toBe(2));

      act(() => { vi.advanceTimersByTime(3000); });
      await waitFor(() => expect(callCount).toBe(3));
    });

    it('stops polling when status becomes completed', async () => {
      let callCount = 0;
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () => {
          callCount++;
          return HttpResponse.json(mockAnalysisCompleted);
        }),
      );

      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(callCount).toBe(1));

      const prevCount = callCount;
      act(() => { vi.advanceTimersByTime(6000); });
      await waitFor(() => expect(callCount).toBe(prevCount));
    });

    it('stops polling when status is vetoed', async () => {
      let callCount = 0;
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () => {
          callCount++;
          return HttpResponse.json(mockAnalysisVetoed);
        }),
      );

      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => expect(callCount).toBe(1));

      const prevCount = callCount;
      act(() => { vi.advanceTimersByTime(6000); });
      await waitFor(() => expect(callCount).toBe(prevCount));
    });
  });

  describe('signal color helpers (via rendered output)', () => {
    beforeEach(() => {
      server.use(
        http.get(`${API_BASE_URL}/analysis/:id`, () =>
          HttpResponse.json(mockAnalysisCompleted),
        ),
      );
    });

    it('applies bull-emphasis color class for BUY signal', async () => {
      render(<Dashboard sessionId="s1" onBack={vi.fn()} />);
      await waitFor(() => {
        const buyEls = screen.getAllByText('BUY');
        expect(buyEls.some(el => el.className.includes('bull-emphasis'))).toBe(true);
      });
    });
  });
});
