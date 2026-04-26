import type { AnalysisResult, VetoReason } from '../api';

export const mockTickers = [
  { ticker: 'AAPL', company_name: 'Apple Inc.', sector: 'Technology', exchange: 'NASDAQ' },
  { ticker: 'TSLA', company_name: 'Tesla Inc.', sector: 'Consumer Cyclical', exchange: 'NASDAQ' },
  { ticker: 'NVDA', company_name: 'NVIDIA Corporation', sector: 'Technology', exchange: 'NASDAQ' },
  { ticker: 'MSFT', company_name: 'Microsoft Corporation', sector: 'Technology', exchange: 'NASDAQ' },
  { ticker: 'AMZN', company_name: 'Amazon.com Inc.', sector: 'Consumer Cyclical', exchange: 'NASDAQ' },
];

export const mockVetoReasons: VetoReason[] = [
  {
    metric: 'beneish_m_score',
    value: -1.2,
    threshold: -1.78,
    interpretation: 'High likelihood of earnings manipulation detected.',
  },
  {
    metric: 'altman_z_score',
    value: 1.5,
    threshold: 1.8,
    interpretation: 'Company shows signs of financial distress.',
  },
];

const mockReport = {
  final_signal: 'BUY',
  overall_confidence: 0.82,
  summary: 'Apple demonstrates strong fundamentals with robust revenue growth and healthy margins.',
  detailed_breakdown: {
    technical: {
      signal: 'BUY',
      confidence: 0.78,
      reasoning: 'Price is above 200-day MA with bullish MACD crossover.',
      metrics: {
        current_price: 189.5,
        trend: 'Uptrend',
        rsi: 58.4,
        macd_signal: 'Bullish',
        volume_analysis: 'High',
        support_level: 175.0,
        resistance_level: 200.0,
        moving_average_signals: {
          sma_50: 'Bullish',
          sma_200: 'Bullish',
          ema_20: 'Neutral',
        },
      },
    },
    fundamental: {
      signal: 'BUY',
      confidence: 0.85,
      reasoning: 'Strong revenue growth and healthy profit margins.',
      details: {
        financial_health: 'Strong',
        growth_trajectory: 'Accelerating',
        valuation: 'Fair',
        pe_ratio: 28.5,
        pb_ratio: 45.2,
        peg_ratio: 1.8,
        debt_to_equity: '0.19',
        revenue_growth: 8.1,
        profit_margin: 25.3,
        dividend_yield: 0.5,
        altman_z_score: 4.2,
        beneish_m_score: -2.1,
        return_on_capital_employed: 0.35,
        interest_coverage: 22.5,
        days_sales_in_inventory: 8.3,
      },
    },
    sector: {
      signal: 'BULLISH',
      confidence: 0.75,
      reasoning: 'Technology sector showing strong momentum.',
      metrics: { sector_rank: '1', peer_comparison: 'Outperforming' },
    },
    management: {
      signal: 'STRONG',
      confidence: 0.8,
      reasoning: 'Experienced leadership with proven track record.',
      metrics: { ceo_tenure: '10 years', insider_ownership: '0.05%' },
      risks: ['Succession planning risk', 'Key person dependency on Tim Cook'],
    },
    quant: {
      valuation_score: 7,
      growth_score: 8,
      financial_health_score: 9,
      summary: 'Strong quantitative profile across all metrics.',
      key_metrics: [
        { label: 'P/E Ratio', value: '28.5', verdict: 'neutral' },
        { label: 'PEG Ratio', value: '1.8', verdict: 'neutral' },
        { label: 'ROE', value: '28%', verdict: 'good' },
        { label: 'Debt/Equity', value: '1.7', verdict: 'bad' },
      ],
    },
    risk: {
      bear_case_probability: 25,
      worst_case_scenario: 'Revenue decline due to iPhone saturation and trade tensions.',
      downside_risks: ['Supply chain disruption', 'Regulatory headwinds in EU'],
      macro_threats: ['Rising interest rates', 'USD strength'],
      fraud_risk: 'No forensic signals detected.',
    },
  },
};

export const mockAnalysisProcessing: AnalysisResult = {
  id: 'session-abc-123',
  ticker: 'AAPL',
  status: 'processing',
  created_at: '2026-04-17T10:00:00',
  summary: null,
  report: null,
  logs: [],
};

export const mockAnalysisCompleted: AnalysisResult = {
  id: 'session-abc-123',
  ticker: 'AAPL',
  status: 'completed',
  created_at: '2026-04-17T10:00:00',
  summary: 'Apple demonstrates strong fundamentals.',
  report: mockReport,
  logs: [
    {
      type: 'thought',
      timestamp: '10:00:01',
      agent: 'TechnicalAgent',
      message: 'Analyzing price action',
      content: 'Price is above 200-day MA.',
    },
  ],
  pipeline_engine: 'langgraph',
};

export const mockAnalysisFailed: AnalysisResult = {
  id: 'session-fail-456',
  ticker: 'ENRN',
  status: 'failed',
  created_at: '2026-04-17T10:05:00',
  summary: null,
  report: { logs: ['Agent timeout', 'Data unavailable'] },
  logs: [],
};

export const mockAnalysisVetoed: AnalysisResult = {
  id: 'session-veto-789',
  ticker: 'ENRN',
  status: 'vetoed',
  created_at: '2026-04-17T10:05:00',
  summary: null,
  report: null,
  logs: [],
  veto_reasons: mockVetoReasons,
};

export const mockHistory = [
  {
    id: 'session-abc-123',
    ticker: 'AAPL',
    status: 'completed',
    created_at: '2026-04-17T10:00:00',
  },
  {
    id: 'session-fail-456',
    ticker: 'ENRN',
    status: 'failed',
    created_at: '2026-04-17T09:30:00',
  },
  {
    id: 'session-proc-000',
    ticker: 'TSLA',
    status: 'processing',
    created_at: '2026-04-17T10:10:00',
  },
];
