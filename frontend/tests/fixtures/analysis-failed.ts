export const analysisFailed = {
  id: 'mock-fail-001',
  ticker: 'FAIL',
  status: 'failed' as const,
  created_at: '2026-04-17T12:00:00',
  logs: ['Agent pipeline encountered unrecoverable error', 'Timeout on fundamental data fetch'],
  report: { logs: ['Agent pipeline error', 'Timeout on fundamental data fetch'] },
};
