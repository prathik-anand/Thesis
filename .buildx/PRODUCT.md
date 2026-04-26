<!-- Last verified: 2026-04-18 by codebase exploration -->

# Thesis — Product Knowledge File

## What We Do

Thesis is an autonomous multi-agent investment research platform powered by Gemini 3.0 Pro/Flash and LangGraph. It orchestrates 6 specialized AI agents to perform deep forensic analysis of any publicly traded stock, verify data with computer vision, and resolve conflicting signals into an institutional-grade investment thesis with a BUY/SELL/HOLD verdict and confidence score — in minutes. Users can then interrogate the report through a multimodal chat interface with image upload and voice input.

## Who Uses It

### Persona: Individual Investor
- **Who**: Self-directed retail investors researching stocks before buy/sell decisions
- **Goals**: Get Wall Street-caliber fundamental + technical + risk analysis without manually reading SEC filings, earnings calls, or analyst reports
- **Pain Points**: Overwhelmed by raw financial data, no structured framework for evaluating a stock, time-consuming manual research across multiple sources
- **Usage Pattern**: On-demand per ticker analysis. Enter ticker, wait for report, read summary, drill into specific tabs, ask follow-up questions via chat
- **Technical Level**: Semi-technical (comfortable reading financial metrics but not writing code)

### Persona: Portfolio Manager / Analyst
- **Who**: Investment professionals reviewing stocks for portfolio allocation decisions
- **Goals**: Rapid first-pass screening with structured output across multiple dimensions (fundamental, technical, quant, sector, management, risk). Use as a starting point before deeper manual due diligence
- **Pain Points**: Manual multi-dimensional analysis is slow, needs a systematic framework that covers blind spots, wants a debate-tested thesis not just one-sided analysis
- **Usage Pattern**: Frequent analysis of multiple tickers. Reviews governance gate results (veto mechanism), examines debate transcripts between agents, uses chat for targeted follow-up questions
- **Technical Level**: Technical (deep financial literacy, expects precise metrics)

## Problems We Solve

1. **Fragmented Research**: Financial data is scattered across Yahoo Finance, SEC filings, earnings transcripts, and news — Thesis consolidates it into a single structured report with six analyst perspectives
2. **Analysis Paralysis**: Individual investors lack a framework for evaluating stocks systematically — Thesis provides a repeatable, multi-dimensional pipeline (Technical, Fundamental, Quant, Sector, Management, Risk)
3. **Confirmation Bias**: Single-analyst research tends toward one-sided conclusions — the pipeline includes a governance gate, risk challenge/rebuttal debate, and a pre-mortem agent that actively tries to destroy the thesis
4. **Time Cost**: Manual deep-dive research takes hours per ticker — Thesis produces a comprehensive report in minutes with parallel agent execution
5. **Follow-up Friction**: After reading a report, users have questions but no analyst to ask — Thesis provides a context-aware chat agent that knows the full report, can search the web, and supports image/voice input

## Key Features

| Feature | Description | User Benefit |
|---------|-------------|--------------|
| Multi-Agent Analysis Pipeline | Six specialist agents (Technical, Fundamental, Quant, Sector, Management, Risk) run in parallel via LangGraph scatter-gather, synthesized by a Portfolio Manager aggregator | Comprehensive analysis across all dimensions, not just one perspective |
| Governance Gate | Deterministic veto based on Beneish M-Score (>-1.78 = manipulation risk) and Altman Z-Score (<1.8 = distress risk). Pure Python math, not LLM inference | Automatic red-flag detection — no amount of bullish narrative overrides forensic accounting |
| Debate Pipeline (CrewAI mode) | Phase 2: Risk Challenge -> Fundamental Rebuttal -> Pre-Mortem -> Final Verdict. Agents actively argue, concede, and stress-test the thesis | Reduces confirmation bias by forcing adversarial reasoning into the output |
| Valuation Engine | DCF with terminal value, Reverse DCF (implied growth given price), Monte Carlo simulation with confidence intervals, Gordon Growth Model | Multiple valuation methodologies cross-validated, not a single-number estimate |
| Structured Output Schemas | Pydantic-validated typed output from every agent (TechnicalAnalysis, FundamentalAnalysis, QuantAnalysisOutput, etc.) | Consistent, machine-readable report structure. No hallucinated formats |
| Real-Time Agent Log Streaming | SSE stream of tool calls, thoughts, and lifecycle events during analysis (in-memory during processing, persisted to DB on completion) | Users watch the pipeline work in real-time — transparency into what each agent is doing |
| Context-Aware Chat | Post-analysis chat with multi-step reasoning graph (image_analyzer -> query_rewriter -> planner -> executor -> validator -> responder). Knows the full report, active tab, and selected text | Targeted follow-up questions grounded in the analysis data |
| Multimodal Input | Image upload via Supabase Storage (drag/drop charts, screenshots), voice transcription via Gemini 3.0 Flash browser SDK (sub-100ms latency) | Share screenshots of charts for visual analysis, ask questions by voice |
| Analysis History | Browser-session-based history sidebar showing all past analyses with status and ticker | Quick access to prior analyses without re-running them |
| Dual Pipeline Engine | Feature-flagged routing between LangGraph (scatter-gather DAG) and CrewAI (two-phase debate flow) via `PIPELINE_ENGINE` env var | Flexibility to compare pipeline architectures |
| 50+ Financial Metrics | Altman Z-Score, Beneish M-Score, ROIC, FCF Yield, WACC, Interest Coverage, DCF, Monte Carlo — computed from raw financial data, not LLM-generated | Forensic-grade quantitative metrics that catch what narrative analysis misses |

## Product Principles

1. **Data Over Narrative**: Every claim in the report must trace to a specific data point from a financial API or web search. Agents are not allowed to hallucinate metrics — structured output schemas enforce this
2. **Adversarial by Design**: A bullish-only report is a bad report. The pipeline must include mechanisms that actively challenge the thesis (governance gate, risk challenge, pre-mortem). Confirmation bias is the primary enemy
3. **Transparency > Polish**: Users should see how the analysis was produced — real-time agent logs, tool call traces, debate transcripts. A polished report with hidden reasoning is less valuable than a raw report with full provenance
4. **Deterministic Gates Over LLM Judgment for Red Flags**: Critical safety checks (Beneish M-Score, Altman Z-Score) are pure Python math, not LLM inference. The LLM can be wrong about fraud detection; arithmetic cannot
5. **No Trade Execution**: Thesis is strictly an intelligence and research engine. It produces BUY/SELL/HOLD signals but never connects to broker APIs or executes trades. The human makes the final decision

## Competitors

| Competitor | Description | Strengths | Weaknesses |
|-----------|-------------|-----------|------------|
| Screener.in / Trendlyne | Indian equity screening and data platforms | Comprehensive Indian market data, established user base, pre-built screens | No AI synthesis, no multi-agent analysis, user must interpret raw data themselves |
| Koyfin / Tikr | Financial terminal alternatives | Rich data visualization, multi-market coverage, institutional-grade data | No automated thesis generation, no adversarial analysis, requires manual interpretation |
| ChatGPT / Claude chat | General-purpose LLMs used for stock analysis | Accessible, conversational, wide knowledge | No structured pipeline, no real-time financial data tools, no governance gates, prone to hallucination on specific metrics, no typed output schemas |
| AlphaResearch / Daloopa | AI-powered financial research tools | Professional data extraction, structured financial models | Expensive, enterprise-focused, no debate/adversarial pipeline, no real-time agent transparency |

## Differentiators

1. **Multi-Agent Debate Architecture**: No competitor runs adversarial agent debates (Risk Challenge -> Rebuttal -> Pre-Mortem) — most produce single-pass analysis
2. **Deterministic Governance Gate**: Pure-math veto on forensic accounting metrics before any subjective analysis. Unique — other AI tools let the LLM decide if a company is risky
3. **Full Agent Transparency**: Real-time SSE streaming of every tool call, thought, and decision. Users see the sausage being made
4. **Structured + Interactive**: Typed Pydantic output for consistent reports PLUS a context-aware chat agent for drill-down. Not just a static report, not just a chatbot — both
5. **Multi-Methodology Valuation**: DCF, Reverse DCF, Monte Carlo, and Gordon Growth Model cross-validated — not a single price target

## How It Works

### Architecture
```
User enters ticker
    -> POST /api/v1/analysis (creates session, starts background pipeline)
    -> Frontend polls status + streams agent logs via SSE

Pipeline (LangGraph mode — scatter-gather):
    Orchestrator -> [Quant, Technical, Fundamental, Sector, Management, Risk] (parallel)
                 -> Aggregator (Portfolio Manager synthesis)
                 -> Store report to DB

Pipeline (CrewAI mode — two-phase debate):
    Phase 1: [Fundamental, Technical, Quant, Sector, Management, Risk] (parallel data gathering)
           -> Governance Gate (Beneish M-Score + Altman Z-Score check)
           -> If VETOED: stop, store veto reasons
           -> If PASSED: Phase 2
    Phase 2: Risk Challenge -> Fundamental Rebuttal -> Pre-Mortem -> Lead PM Verdict (sequential)
           -> Store report to DB

Post-analysis chat:
    User message -> Image Analyzer -> Query Rewriter -> Planner -> Executor (tools: web search, news)
                -> Validator -> Responder (with full report context)
```

### Tech Stack
- **Backend**: Python 3.11+, FastAPI, SQLAlchemy 2.0+ (async), Alembic, LangGraph + CrewAI
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Recharts, Framer Motion
- **AI Models**: Google Gemini 3.0 Pro (deep reasoning, long context), Gemini 3.0 Flash (voice/vision, low-latency)
- **Data Sources**: yfinance (market data, financials, insider trades, news), DuckDuckGo (web search)
- **Database**: PostgreSQL via asyncpg (production via Supabase)
- **Observability**: Langfuse (optional LLM tracing)
- **Storage**: Supabase Storage (chat image uploads)
- **Testing**: pytest (backend), Vitest + Testing Library + MSW (frontend), Playwright (E2E)

### API Surface
- **Base URL**: `/api/v1`
- **Analysis**: trigger analysis, poll status/results
- **Chat**: session management, message history, streamed responses (SSE)
- **Tickers**: autocomplete search list
- **Health**: `/health`

Agents discover endpoints from the codebase — see `backend/app/api/endpoints/` for current routes.

## Known Limitations

| Limitation | Reason | Future Plan |
|-----------|--------|-------------|
| No user authentication | MVP scope — browser session ID in localStorage | Supabase Auth or similar |
| No rate limiting or API cost controls | Each analysis makes 7-11 LLM calls with no budget gate | Usage tracking, caching completed analyses |
| yfinance data reliability | Unofficial Yahoo Finance scraper, can fail on rate limits | Consider paid data APIs |
| Governance gate only in CrewAI mode | LangGraph pipeline has no veto mechanism | Backport governance gate to LangGraph pipeline |
| No price chart visualization | Technical tab shows metrics but no candlestick/OHLC chart | Add charting library |
| CORS fully open (`allow_origins=["*"]`) | Development convenience | Lock down for production |
| Chat context window shallow | Only last 10 messages sent as context | Make configurable, consider summarization |

## Integrations

| Integration | Purpose | Configuration |
|-------------|---------|---------------|
| Google Gemini API | All LLM calls (agent analysis, chat, structured output) | `GOOGLE_API_KEY`, `GEMINI_MODEL_NAME` |
| yfinance | Market data, financials, insider trades, ownership, news | No API key (scraper) |
| DuckDuckGo Search | Web search for market trends, governance research | No API key |
| Supabase (PostgreSQL) | Production database | `DATABASE_URL` |
| Supabase Storage | Chat image uploads | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_BUCKET` |
| Langfuse | LLM observability and tracing | `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_HOST` |
| Google Generative AI (browser SDK) | Voice transcription in chat | `VITE_GEMINI_API_KEY` |

## Glossary

| Term | Definition |
|------|-----------|
| Beneish M-Score | 8-factor forensic accounting metric. Score > -1.78 suggests likely earnings manipulation. Used in governance gate |
| Altman Z-Score | 5-factor financial distress predictor. Score < 1.8 indicates financial distress. Used in governance gate |
| Governance Gate | Deterministic (non-LLM) checkpoint that vetoes analysis if forensic metrics indicate fraud risk or financial distress |
| Veto | Pipeline halt triggered by governance gate. No further analysis is produced — the report shows veto reasons with metric values and thresholds |
| Scatter-Gather | LangGraph pipeline pattern where agents fan-out in parallel and fan-in to an aggregator |
| Pre-Mortem | Devil's advocate agent that imagines "it is 12 months later and the investment lost 30%" — identifies consensus blind spots |
| DCF | Discounted Cash Flow — intrinsic value based on projected future cash flows discounted to present value |
| Reverse DCF | Given current market price, what growth rate is implied? Lets users judge if the market's expectations are reasonable |
| Monte Carlo | Probabilistic valuation running thousands of simulations with randomized inputs to produce a distribution of fair values |
| ROIC | Return on Invested Capital — NOPAT / Invested Capital. Measures how efficiently capital is deployed |
| FCF Yield | Free Cash Flow / Market Cap. Higher = more cash generation per dollar of market value |
| WACC | Weighted Average Cost of Capital — the discount rate used in DCF valuation |
