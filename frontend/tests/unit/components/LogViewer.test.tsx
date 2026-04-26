import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LogViewer from '../../../src/components/LogViewer';

const makeLog = (overrides = {}) => ({
  type: 'info' as const,
  timestamp: '10:00:01',
  agent: 'TestAgent',
  message: 'Test message',
  content: 'Test content',
  ...overrides,
});

describe('LogViewer', () => {
  describe('empty state', () => {
    it('renders "Waiting for agent activity..." when no logs', () => {
      render(<LogViewer sessionId="s1" initialLogs={[]} isProcessing={false} />);
      expect(screen.getByText(/Waiting for agent activity/i)).toBeInTheDocument();
    });

    it('shows "Reasoning Engine" header', () => {
      render(<LogViewer sessionId="s1" initialLogs={[]} isProcessing={false} />);
      expect(screen.getByText(/Reasoning Engine/i)).toBeInTheDocument();
    });

    it('shows "Analysis Trace" label', () => {
      render(<LogViewer sessionId="s1" initialLogs={[]} isProcessing={false} />);
      expect(screen.getByText(/Analysis Trace/i)).toBeInTheDocument();
    });

    it('shows "0 steps" when no logs', () => {
      render(<LogViewer sessionId="s1" initialLogs={[]} isProcessing={false} />);
      expect(screen.getByText(/0 steps/i)).toBeInTheDocument();
    });
  });

  describe('log entry rendering', () => {
    it('renders log entry with agent name', () => {
      const logs = [makeLog({ agent: 'TechnicalAgent', type: 'thought', content: 'Analyzing trend.' })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/TechnicalAgent/i)).toBeInTheDocument();
    });

    it('shows step count matching logs length', () => {
      const logs = [makeLog(), makeLog(), makeLog()];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/3 steps/i)).toBeInTheDocument();
    });

    it('renders "Thought" label for thought type logs', () => {
      const logs = [makeLog({ type: 'thought', agent: 'A1', content: 'Some reasoning.' })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Thought/i)).toBeInTheDocument();
    });

    it('renders tool name for tool type logs', () => {
      const logs = [makeLog({ type: 'tool', tool_name: 'search_web', agent: 'A1', args: { query: 'AAPL earnings' } })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Web Search/i)).toBeInTheDocument();
    });

    it('renders "Error" label for error type logs', () => {
      const logs = [makeLog({ type: 'error', agent: 'A1', content: 'Something failed.' })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Error/i)).toBeInTheDocument();
    });

    it('renders "Info" label for info type logs', () => {
      const logs = [makeLog({ type: 'info', agent: 'A1', content: 'Pipeline started.' })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Info/i)).toBeInTheDocument();
    });

    it('renders timestamp for each log entry', () => {
      const logs = [makeLog({ timestamp: '12:34:56' })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText('12:34:56')).toBeInTheDocument();
    });
  });

  describe('expand / collapse', () => {
    it('collapses the log panel when header is clicked', async () => {
      const logs = [makeLog({ type: 'thought', content: 'Deep reasoning.' })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      const header = screen.getByText(/Analysis Trace/i).closest('div')!;
      await userEvent.click(header);
      // After collapse, log content should not be visible
      await waitFor(() => {
        expect(screen.queryByText(/Deep reasoning/i)).not.toBeInTheDocument();
      });
    });

    it('re-expands the log panel on second click', async () => {
      const logs = [makeLog({ type: 'thought', content: 'Visible content.' })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      const header = screen.getByText(/Analysis Trace/i).closest('div')!;
      await userEvent.click(header);
      await userEvent.click(header);
      await waitFor(() => {
        expect(screen.getByText(/Visible content/i)).toBeInTheDocument();
      });
    });
  });

  describe('processing state', () => {
    it('shows pulsing indicator when isProcessing=true', () => {
      render(<LogViewer sessionId="s1" initialLogs={[]} isProcessing={true} />);
      // A pulse span exists in the header
      const header = screen.getByText(/Reasoning Engine/i).closest('h3');
      expect(header?.querySelector('.animate-pulse')).toBeDefined();
    });

    it('shows "Thinking..." indicator when processing with no logs', () => {
      render(<LogViewer sessionId="s1" initialLogs={[]} isProcessing={true} />);
      expect(screen.getByText(/Thinking/i)).toBeInTheDocument();
    });
  });

  describe('log parsing', () => {
    it('parses string logs containing "Insight:" as thought type', () => {
      const rawLogs = ['Insight: Market is bullish'] as any;
      render(<LogViewer sessionId="s1" initialLogs={rawLogs} isProcessing={false} />);
      expect(screen.getByText(/Thought/i)).toBeInTheDocument();
    });

    it('parses string logs containing "Tool Usage:" as tool type', () => {
      const rawLogs = ['Tool Usage: search_web called'] as any;
      render(<LogViewer sessionId="s1" initialLogs={rawLogs} isProcessing={false} />);
      expect(screen.getByText(/Tool/i)).toBeInTheDocument();
    });

    it('parses string logs containing "ERROR" as error type', () => {
      const rawLogs = ['ERROR: Something went wrong'] as any;
      render(<LogViewer sessionId="s1" initialLogs={rawLogs} isProcessing={false} />);
      expect(screen.getByText(/Error/i)).toBeInTheDocument();
    });

    it('parses valid JSON log strings into LogEntry objects', () => {
      const jsonLog = JSON.stringify({
        type: 'thought',
        timestamp: '11:00:00',
        agent: 'JsonAgent',
        message: 'json msg',
        content: 'JSON parsed content',
      });
      const rawLogs = [jsonLog] as any;
      render(<LogViewer sessionId="s1" initialLogs={rawLogs} isProcessing={false} />);
      expect(screen.getByText(/JsonAgent/i)).toBeInTheDocument();
    });
  });

  describe('tool input formatting (via content)', () => {
    it('shows search query for search_web tool', () => {
      const logs = [makeLog({
        type: 'tool',
        tool_name: 'search_web',
        agent: 'A',
        args: { query: 'AAPL earnings report' },
        content: 'search',
      })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      // Expanded tool content shows formatted args
      expect(screen.getByText(/Searching for: "AAPL earnings report"/i)).toBeInTheDocument();
    });

    it('shows ticker for get_financials tool', () => {
      const logs = [makeLog({
        type: 'tool',
        tool_name: 'get_financials',
        agent: 'A',
        args: { ticker: 'AAPL' },
        content: 'financials',
      })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Analyzing ticker: AAPL/i)).toBeInTheDocument();
    });

    it('shows URL for url-based tools', () => {
      const logs = [makeLog({
        type: 'tool',
        tool_name: 'read_report',
        agent: 'A',
        args: { url: 'https://example.com/report' },
        content: 'reading',
      })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Reading URL: https:\/\/example.com\/report/i)).toBeInTheDocument();
    });
  });

  describe('tool name formatting', () => {
    it('maps search_web to "Web Search"', () => {
      const logs = [makeLog({ type: 'tool', tool_name: 'search_web', agent: 'A', args: {} })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Web Search/i)).toBeInTheDocument();
    });

    it('maps get_company_news to "News Search"', () => {
      const logs = [makeLog({ type: 'tool', tool_name: 'get_company_news', agent: 'A', args: {} })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/News Search/i)).toBeInTheDocument();
    });

    it('capitalizes unknown tool names from snake_case', () => {
      const logs = [makeLog({ type: 'tool', tool_name: 'custom_analysis_tool', agent: 'A', args: {} })];
      render(<LogViewer sessionId="s1" initialLogs={logs} isProcessing={false} />);
      expect(screen.getByText(/Custom Analysis Tool/i)).toBeInTheDocument();
    });
  });
});
