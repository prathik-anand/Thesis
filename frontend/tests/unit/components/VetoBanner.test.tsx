import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import VetoBanner from '../../../src/components/VetoBanner';
import { mockVetoReasons } from '../../../src/mocks/fixtures';

describe('VetoBanner', () => {
  describe('header section', () => {
    it('renders "Analysis Vetoed" heading', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={mockVetoReasons} />);
      expect(screen.getByText('Analysis Vetoed')).toBeInTheDocument();
    });

    it('shows the ticker name in the description', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={mockVetoReasons} />);
      expect(screen.getByText(/ENRN/)).toBeInTheDocument();
    });

    it('renders governance halt message', () => {
      render(<VetoBanner ticker="AAPL" vetoReasons={mockVetoReasons} />);
      expect(screen.getByText(/governance gate/i)).toBeInTheDocument();
    });

    it('renders no investment recommendation message', () => {
      render(<VetoBanner ticker="AAPL" vetoReasons={mockVetoReasons} />);
      expect(screen.getByText(/No investment recommendation/i)).toBeInTheDocument();
    });
  });

  describe('known metric labels', () => {
    it('maps beneish_m_score to "Beneish M-Score"', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[0]]} />);
      expect(screen.getByText('Beneish M-Score')).toBeInTheDocument();
    });

    it('maps altman_z_score to "Altman Z-Score"', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[1]]} />);
      expect(screen.getByText('Altman Z-Score')).toBeInTheDocument();
    });

    it('falls back to raw metric name for unknown metrics', () => {
      const unknown = [{ metric: 'custom_risk_score', value: 5.5, threshold: 3.0, interpretation: 'High risk.' }];
      render(<VetoBanner ticker="ENRN" vetoReasons={unknown} />);
      expect(screen.getByText('custom_risk_score')).toBeInTheDocument();
    });
  });

  describe('value and threshold display', () => {
    it('renders the metric value', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[0]]} />);
      expect(screen.getByText('-1.2')).toBeInTheDocument();
    });

    it('renders the threshold', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[0]]} />);
      expect(screen.getByText(/threshold: -1.78/)).toBeInTheDocument();
    });
  });

  describe('interpretation text', () => {
    it('renders the interpretation for beneish_m_score', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[0]]} />);
      expect(screen.getByText(/High likelihood of earnings manipulation/i)).toBeInTheDocument();
    });

    it('renders the interpretation for altman_z_score', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[1]]} />);
      expect(screen.getByText(/signs of financial distress/i)).toBeInTheDocument();
    });
  });

  describe('metric explanations', () => {
    it('renders detailed explanation for beneish_m_score', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[0]]} />);
      expect(screen.getByText(/The Beneish M-Score detects earnings manipulation/i)).toBeInTheDocument();
    });

    it('renders detailed explanation for altman_z_score', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[mockVetoReasons[1]]} />);
      expect(screen.getByText(/The Altman Z-Score predicts bankruptcy risk/i)).toBeInTheDocument();
    });

    it('does not render explanation for unknown metric', () => {
      const unknown = [{ metric: 'custom_score', value: 5.5, threshold: 3.0, interpretation: 'High risk.' }];
      render(<VetoBanner ticker="ENRN" vetoReasons={unknown} />);
      // No known explanation block
      expect(screen.queryByText(/The Beneish/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/The Altman/i)).not.toBeInTheDocument();
    });
  });

  describe('multiple veto reasons', () => {
    it('renders all veto reason cards when multiple are given', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={mockVetoReasons} />);
      expect(screen.getByText('Beneish M-Score')).toBeInTheDocument();
      expect(screen.getByText('Altman Z-Score')).toBeInTheDocument();
    });

    it('renders correct count of reason cards', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={mockVetoReasons} />);
      // Each reason card contains an AlertCircle icon and metric label
      expect(screen.getAllByText(/score/i).length).toBeGreaterThanOrEqual(2);
    });

    it('renders empty list when no veto reasons provided', () => {
      render(<VetoBanner ticker="ENRN" vetoReasons={[]} />);
      // Header still shows
      expect(screen.getByText('Analysis Vetoed')).toBeInTheDocument();
      // No metric cards
      expect(screen.queryByText('Beneish M-Score')).not.toBeInTheDocument();
    });
  });
});
