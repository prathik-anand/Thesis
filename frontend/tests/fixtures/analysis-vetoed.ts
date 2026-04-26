export const analysisVetoed = {
  id: 'mock-veto-001',
  ticker: 'SCAM',
  status: 'vetoed' as const,
  created_at: '2026-04-17T12:00:00',
  logs: ['Governance check failed'],
  veto_reasons: [
    { metric: 'debt_to_equity', value: 8.5, threshold: 3.0, interpretation: 'Dangerously over-leveraged' },
    { metric: 'altman_z_score', value: 0.8, threshold: 1.8, interpretation: 'High bankruptcy risk' },
  ],
  report: null,
};
