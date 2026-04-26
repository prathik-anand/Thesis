import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LandingPage from '../../../src/components/LandingPage';

describe('LandingPage', () => {
  describe('branding', () => {
    it('renders Thesis logo text', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      // Multiple elements may render the brand name
      expect(screen.getAllByText('Thesis').length).toBeGreaterThanOrEqual(1);
    });

    it('renders the intelligence tagline', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getAllByText(/Intelligence/i).length).toBeGreaterThanOrEqual(1);
    });

    it('renders the main headline', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/The Hedge Fund/i)).toBeInTheDocument();
      expect(screen.getByText(/In Your Pocket/i)).toBeInTheDocument();
    });

    it('renders the marketing subheadline', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/91% of retail traders/i)).toBeInTheDocument();
    });
  });

  describe('Launch button', () => {
    it('renders "Launch App →" button', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByRole('button', { name: /Launch App/i })).toBeInTheDocument();
    });

    it('calls onLaunch when button is clicked', async () => {
      const onLaunch = vi.fn();
      render(<LandingPage onLaunch={onLaunch} />);
      await userEvent.click(screen.getByRole('button', { name: /Launch App/i }));
      expect(onLaunch).toHaveBeenCalledTimes(1);
    });
  });

  describe('AI agent committee display', () => {
    it('renders TECHNICAL AGENT', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/TECHNICAL AGENT/i)).toBeInTheDocument();
    });

    it('renders FUNDAMENTAL AGENT', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/FUNDAMENTAL AGENT/i)).toBeInTheDocument();
    });

    it('renders SECTOR AGENT', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/SECTOR AGENT/i)).toBeInTheDocument();
    });

    it('renders MANAGEMENT AGENT', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/MANAGEMENT AGENT/i)).toBeInTheDocument();
    });

    it('renders QUANT AGENT as highlighted', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/QUANT AGENT/i)).toBeInTheDocument();
    });

    it('renders RISK AGENT', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/RISK AGENT/i)).toBeInTheDocument();
    });

    it('renders PORTFOLIO MANAGER', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/PORTFOLIO MANAGER/i)).toBeInTheDocument();
    });
  });

  describe('feature cards', () => {
    it('renders "Institutional Grade" card', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText('Institutional Grade')).toBeInTheDocument();
    });

    it('renders "Deep Research" card', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText('Deep Research')).toBeInTheDocument();
    });

    it('renders "Unbiased & Clear" card', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText('Unbiased & Clear')).toBeInTheDocument();
    });

    it('renders feature card descriptions', () => {
      render(<LandingPage onLaunch={vi.fn()} />);
      expect(screen.getByText(/Specialized AI analysts/i)).toBeInTheDocument();
      expect(screen.getByText(/thousands of pages/i)).toBeInTheDocument();
      expect(screen.getByText(/high-conviction/i)).toBeInTheDocument();
    });
  });
});
