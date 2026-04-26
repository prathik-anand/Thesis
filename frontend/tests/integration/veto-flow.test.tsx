import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../src/mocks/server';
import App from '../../src/App';
import { mockAnalysisVetoed, mockVetoReasons } from '../../src/mocks/fixtures';
import { API_BASE_URL } from '../../src/api';

vi.mock('../../src/components/ChatWidget', () => ({
  ChatWidget: () => null,
}));

async function launchApp() {
  await userEvent.click(screen.getByText(/Launch App/i));
  await waitFor(() => screen.getByPlaceholderText(/Search Ticker/i));
}

describe('Integration: Veto flow', () => {
  beforeEach(() => {
    localStorage.clear();
    // Override analysis result to return vetoed
    server.use(
      http.get(`${API_BASE_URL}/analysis/:id`, () =>
        HttpResponse.json(mockAnalysisVetoed),
      ),
    );
  });

  it('search returns vetoed status → VetoBanner is displayed', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() =>
      expect(screen.getByText('Analysis Vetoed')).toBeInTheDocument(),
    );
  });

  it('shows VETOED label in the header', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => expect(screen.getByText('VETOED')).toBeInTheDocument());
  });

  it('shows "Governance Halt" subtitle', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => expect(screen.getByText(/Governance Halt/i)).toBeInTheDocument());
  });

  it('renders first veto reason metric label', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() =>
      expect(screen.getByText('Beneish M-Score')).toBeInTheDocument(),
    );
  });

  it('renders second veto reason metric label', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() =>
      expect(screen.getByText('Altman Z-Score')).toBeInTheDocument(),
    );
  });

  it('renders correct value for first veto reason', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() =>
      expect(screen.getByText(String(mockVetoReasons[0].value))).toBeInTheDocument(),
    );
  });

  it('renders interpretation text for veto reasons', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() =>
      expect(screen.getByText(/High likelihood of earnings manipulation/i)).toBeInTheDocument(),
    );
  });

  it('does not show executive summary or BUY/SELL signal when vetoed', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => screen.getByText('VETOED'));
    expect(screen.queryByText('Executive Summary')).not.toBeInTheDocument();
    expect(screen.queryByText('BUY')).not.toBeInTheDocument();
  });

  it('"← Analyze Another" from vetoed state returns to search', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => screen.getByText(/Analyze Another/i));
    await userEvent.click(screen.getByText(/Analyze Another/i));

    await waitFor(() =>
      expect(screen.getByPlaceholderText(/Search Ticker/i)).toBeInTheDocument(),
    );
  });

  it('LogViewer is shown on vetoed result page', async () => {
    render(<App />);
    await launchApp();

    const input = screen.getByPlaceholderText(/Search Ticker/i);
    await userEvent.type(input, 'ENRN');
    await userEvent.click(screen.getByRole('button', { name: /Analyze/i }));

    await waitFor(() => screen.getByText('VETOED'));
    expect(screen.getByText(/Reasoning Engine/i)).toBeInTheDocument();
  });
});
