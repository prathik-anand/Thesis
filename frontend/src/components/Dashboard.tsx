
import React, { useEffect, useState } from 'react';
import { getAnalysisResult } from '../api';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, Activity, BarChart3, TrendingUp, Users, AlertCircle, CheckCircle2, ArrowUpRight, ArrowDownRight, Minus, Sparkles } from 'lucide-react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import clsx from 'clsx';
import LogViewer from './LogViewer';
import VetoBanner from './VetoBanner';
import { ChatWidget } from './ChatWidget';
import MonteCarloChart from './MonteCarloChart';
import ValuationVerdictBadge from './ValuationVerdictBadge';

interface DashboardProps {
    sessionId: string;
    onBack: () => void;
}

// Body prose with a soft word-limit. Keeps long analyst writeups from dominating the page;
// reader can expand on demand. Renders newlines (`whitespace-pre-line`).
const ExpandableProse: React.FC<{ text: string; wordLimit?: number }> = ({ text, wordLimit = 200 }) => {
    const [expanded, setExpanded] = useState(false);
    const safe = text ?? '';
    const words = safe.split(/\s+/).filter(Boolean);
    const isLong = words.length > wordLimit;
    const display = !expanded && isLong ? words.slice(0, wordLimit).join(' ') + '…' : safe;
    return (
        <p className="font-serif text-body-lg text-ink-secondary leading-relaxed whitespace-pre-line">
            {display}
            {isLong && (
                <>
                    {' '}
                    <button
                        onClick={() => setExpanded((e) => !e)}
                        className="font-serif italic text-accent-emphasis hover:text-ink transition-colors duration-fast"
                    >
                        {expanded ? 'Show less' : 'Read more →'}
                    </button>
                </>
            )}
        </p>
    );
};

// Editorial chart palette — hex equivalents of the bone/ink/brass/bull/bear/warn tokens.
// Recharts SVG props need concrete strings, not CSS vars, so we mirror the tokens here.
const CHART = {
    bull:        '#5C7A4E', // forest green (bull)
    bear:        '#A33B22', // oxblood (bear)
    warn:        '#B88543', // aged amber (warn)
    info:        '#4F5A8A', // muted indigo (info)
    accent:      '#A8782F', // brass (accent emphasis)
    rule:        '#C2B7A2', // warm rule
    inkTertiary: '#8C8576', // ink tertiary
    inkSecondary:'#5C5648', // ink secondary
    paperRaised: '#F8F2E2', // raised paper
    paperSubtle: '#E5DBC4', // subtle paper
};

const Dashboard: React.FC<DashboardProps> = ({ sessionId, onBack }) => {
    const [data, setData] = useState<any>(null);
    const [status, setStatus] = useState<string>('processing');
    const [activeTab, setActiveTab] = useState('summary');

    // --- Chat Selection Logic ---
    const [selectionTooltip, setSelectionTooltip] = useState<{ x: number, y: number, text: string } | null>(null);
    const [chatContext, setChatContext] = useState<{ selectedText: string } | undefined>(undefined);

    useEffect(() => {
        const handleMouseUp = (e: MouseEvent) => {
            // Ignore clicks on the tooltip itself or inside the Chat Widget
            if ((e.target as HTMLElement).closest('#ask-ai-tooltip')) return;
            if ((e.target as HTMLElement).closest('#chat-widget-container')) return;

            const selection = window.getSelection();
            if (selection && selection.toString().trim().length > 5) {
                // Position relative to cursor with a slight offset
                setSelectionTooltip({
                    x: e.clientX,
                    y: e.clientY - 40, // Above the cursor
                    text: selection.toString().trim()
                });
            } else {
                setSelectionTooltip(null);
            }
        };

        // Only listen for selection inside the dashboard
        const dashboardEl = document.getElementById('dashboard-content');
        if (dashboardEl) {
            dashboardEl.addEventListener('mouseup', handleMouseUp);
        } else {
            document.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, []);

    const handleAskAI = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (selectionTooltip) {
            setChatContext({ selectedText: selectionTooltip.text });
            setSelectionTooltip(null);
            // Clear browser selection
            window.getSelection()?.removeAllRanges();
        }
    };
    // ----------------------------

    useEffect(() => {
        let interval: any;

        const fetchData = async () => {
            try {
                const result = await getAnalysisResult(sessionId);
                setData(result);
                setStatus(result.status);

                if (result.status === 'completed' || result.status === 'failed' || result.status === 'vetoed') {
                    clearInterval(interval);
                }
            } catch (error) {
                console.error("Error fetching status:", error);
            }
        };

        fetchData();
        interval = setInterval(fetchData, 3000); // Poll every 3s

        return () => clearInterval(interval);
    }, [sessionId]);

    if (!data || status === 'processing') {
        return (
            <div className="flex flex-col w-full max-w-5xl mx-auto pt-4">
                {/* Editorial dateline header for the running analysis */}
                <div className="flex items-baseline justify-between pb-3 border-b-2 border-rule-strong mb-1">
                    <div>
                        <span className="kicker">In Progress</span>
                        <h2 className="font-display italic text-headline text-ink leading-none mt-2">
                            Convening the committee<span className="text-accent-emphasis">…</span>
                        </h2>
                    </div>
                    <div className="text-right shrink-0">
                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Status</div>
                        <div className="font-display italic text-subhead text-accent-emphasis leading-none mt-1 flex items-baseline gap-2 justify-end">
                            <span className="h-2 w-2 rounded-full bg-accent-emphasis animate-pulse self-center" />
                            Live
                        </div>
                    </div>
                </div>
                <div className="border-t border-rule-faint mb-6" />

                <p className="font-serif italic text-body-lg text-ink-secondary max-w-prose leading-relaxed mb-2">
                    Six analysts are gathering price action, financial statements, sector signals, governance flags, and risk
                    indicators. The portfolio manager will arbitrate any dissent before issuing a verdict.
                </p>
                <p className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-8">
                    Typical pipeline · 4–6 minutes
                </p>

                {/* Live trace panel */}
                <LogViewer sessionId={sessionId} initialLogs={data?.logs || []} isProcessing={true} />
            </div>
        );
    }

    if (status === 'vetoed') {
        return (
            <div className="w-full pb-20">
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-8">
                    <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground mb-4">
                        &larr; Analyze Another
                    </button>
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="font-display italic text-display text-ink mb-2 leading-none">{data.ticker}</h1>
                            <p className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Analysis Report · {new Date(data.created_at).toLocaleDateString()}</p>
                        </div>
                        <div className="text-right">
                            <div className="font-display italic text-headline text-bear-emphasis">VETOED</div>
                            <div className="text-sm text-bear-emphasis/60">Governance Halt</div>
                        </div>
                    </div>
                </motion.div>
                <VetoBanner
                    ticker={data.ticker}
                    vetoReasons={data.veto_reasons || []}
                />
                <div className="mt-8">
                    <LogViewer sessionId={sessionId} initialLogs={data.logs || []} isProcessing={false} />
                </div>
            </div>
        );
    }

    if (status === 'failed') {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4 text-destructive">
                <AlertCircle className="w-12 h-12" />
                <p>Analysis Generation Failed.</p>
                <div className="w-full max-w-md h-32 bg-secondary/20 rounded p-2 text-xs overflow-auto font-mono text-foreground text-left">
                    {data?.report?.logs?.map((log: string, i: number) => (
                        <div key={i} className="mb-1 text-muted-foreground">&gt; {log}</div>
                    ))}
                </div>
                <button onClick={onBack} className="text-sm underline">Go Back</button>
            </div>
        );
    }

    const report = data.report || {};
    const { detailed_breakdown: details, final_signal, overall_confidence, summary } = report;
    const logs = data.logs || [];

    const getSignalColor = (signal: string) => {
        if (!signal) return "text-ink-tertiary";
        const s = signal.toUpperCase();
        if (s === 'BUY' || s === 'BULLISH' || s === 'STRONG') return "text-bull-emphasis";
        if (s === 'SELL' || s === 'BEARISH' || s === 'WEAK') return "text-bear-emphasis";
        return "text-warn-emphasis";
    };

    const getSentimentStyles = (signal: string | number) => {
        // Editorial card: paper-raised (lighter than page) + brass/bull/bear/warn left rule + elev-2 lift.
        const base = "bg-paper-raised shadow-elev-2 border-l-4";
        if (typeof signal === 'number') {
            if (signal >= 7) return `${base} border-l-bull-emphasis`;
            if (signal <= 4) return `${base} border-l-bear-emphasis`;
            return `${base} border-l-warn-emphasis`;
        }

        if (!signal) return `${base} border-l-rule`;
        const s = String(signal).toUpperCase();

        if (s === 'BUY' || s === 'BULLISH' || s === 'STRONG' || s === 'ACCELERATING' || s === 'UNDERVALUED')
            return `${base} border-l-bull-emphasis`;

        if (s === 'SELL' || s === 'BEARISH' || s === 'WEAK' || s === 'STAGNANT' || s === 'OVERVALUED')
            return `${base} border-l-bear-emphasis`;

        return `${base} border-l-warn-emphasis`;
    };

    const getBadgeStyles = (signal: string) => {
        if (!signal) return "bg-gray-500/10 text-gray-400 border-gray-500/20";
        const s = String(signal).toUpperCase();

        if (s === 'BUY' || s === 'BULLISH' || s === 'STRONG' || s === 'ACCELERATING' || s === 'UNDERVALUED')
            return "bg-bull-subtle text-bull-emphasis border-bull-subtle shadow-[0_0_10px_rgba(16,185,129,0.1)]";

        if (s === 'SELL' || s === 'BEARISH' || s === 'WEAK' || s === 'STAGNANT' || s === 'OVERVALUED')
            return "bg-bear-subtle text-bear-emphasis border-bear-subtle shadow-[0_0_10px_rgba(244,63,94,0.1)]";

        return "bg-warn-subtle text-warn-emphasis border-warn-subtle";
    };

    const getRadarData = (details: any) => {
        if (!details || !details.fundamental || !details.fundamental.details) return [];

        const d = details.fundamental.details;
        const score = (val: string) => {
            const v = (val || '').toLowerCase();
            if (v.includes('strong') || v.includes('accelerating') || v.includes('undervalued')) return 90;
            if (v.includes('stable') || v.includes('fair')) return 70;
            if (v.includes('weak') || v.includes('slowing') || v.includes('overvalued')) return 40;
            return 60; // Default
        };

        const profitMargin = parseFloat(d.profit_margin) || 0;

        return [
            { subject: 'Health', A: score(d.financial_health), fullMark: 100 },
            { subject: 'Growth', A: score(d.growth_trajectory), fullMark: 100 },
            { subject: 'Value', A: score(d.valuation), fullMark: 100 },
            { subject: 'Moat', A: profitMargin > 20 ? 85 : profitMargin > 10 ? 65 : 40, fullMark: 100 },
            { subject: 'Safety', A: (parseFloat(d.debt_to_equity) || 0) < 0.5 ? 90 : (parseFloat(d.debt_to_equity) || 0) < 1.0 ? 65 : 40, fullMark: 100 },
        ];
    };



    const tabs = [
        { id: 'summary', label: 'Summary', icon: FileText },
        { id: 'technical', label: 'Technical', icon: Activity },
        { id: 'fundamental', label: 'Fundamental', icon: BarChart3 },
        { id: 'sector', label: 'Sector', icon: TrendingUp },
        { id: 'management', label: 'Management', icon: Users },
        { id: 'quant', label: 'Quant', icon: BarChart3 },
        { id: 'risk', label: 'Risk', icon: AlertCircle },
        { id: 'logs', label: 'Agent Logs', icon: FileText },
    ];

    return (
        <div className="w-full pb-20">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-8">
                <button onClick={onBack} className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary hover:text-accent-emphasis mb-5 transition-colors duration-fast">
                    ← Analyze another
                </button>
                <div className="flex items-end justify-between gap-6 pb-4 border-b-2 border-rule-strong">
                    <div>
                        <h1 className="font-display italic text-display text-ink leading-[0.85] mb-3 lnum">{data.ticker}</h1>
                        <p className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">
                            Analysis Report
                            <span className="text-rule mx-2">·</span>
                            {new Date(data.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                            <span className="text-rule mx-2">·</span>
                            <span className="font-mono normal-case tracking-normal text-ink-secondary">{logs.length} reasoning steps</span>
                        </p>
                    </div>
                    <div className="text-right shrink-0">
                        <div className={clsx("font-display italic text-headline leading-none lnum", getSignalColor(final_signal))}>
                            {final_signal}
                        </div>
                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mt-2">
                            Confidence
                            <span className="font-mono tracking-normal normal-case text-ink ml-1.5 lnum">{(overall_confidence * 100).toFixed(0)}%</span>
                        </div>
                    </div>
                </div>
                <div className="border-t border-rule-faint mt-1" />
            </motion.div>

            {/* Tabs — editorial section navigator */}
            <div className="flex items-baseline gap-1 overflow-x-auto pb-3 mb-7 border-b border-rule-faint">
                {tabs.map((tab, idx) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={clsx(
                                "relative flex items-center gap-2 px-4 py-2.5 font-sans text-chrome whitespace-nowrap transition-colors duration-fast border-b-2 -mb-[13px]",
                                isActive
                                    ? "border-accent-emphasis text-ink font-medium"
                                    : "border-transparent text-ink-tertiary hover:text-ink"
                            )}
                        >
                            <span className="font-mono text-caption text-ink-tertiary tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                            <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Content */}
            <div className="min-h-[400px]">
                {activeTab === 'logs' && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                        <LogViewer sessionId={sessionId} initialLogs={logs} isProcessing={false} />
                    </motion.div>
                )}

                {activeTab === 'summary' && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                        {/* Executive Summary — leading article */}
                        <article className={clsx("p-6 rounded-md transition-all duration-500", getSentimentStyles(final_signal))}>
                            <div className="flex items-baseline gap-3 mb-1">
                                <span className="kicker">Executive Summary</span>
                            </div>
                            <hr className="rule-h mb-5 mt-2" />
                            <ExpandableProse text={summary} />
                            <div className="mt-6 pt-4 border-t border-rule-faint flex items-baseline justify-between font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">
                                <span>Verdict
                                    <span className={clsx("font-display italic ml-2 normal-case tracking-normal text-body", getSignalColor(final_signal))}>{final_signal}</span>
                                </span>
                                <span className="font-mono tracking-normal normal-case text-ink-secondary lnum">
                                    Confidence&nbsp;{(overall_confidence * 100).toFixed(0)}%
                                </span>
                            </div>
                        </article>

                        {/* Section kicker for the metric strip */}
                        <div>
                            <span className="kicker">Signal Board</span>
                            <hr className="rule-h mt-2 mb-4" />
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className={clsx("p-5 rounded-md", getSentimentStyles(details?.technical?.signal))}>
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-2">Technical</div>
                                    <div className={clsx("font-display italic text-subhead leading-none lnum", getSignalColor(details?.technical?.signal))}>{details?.technical?.signal}</div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-2">trend &amp; momentum</div>
                                </div>
                                <div className={clsx("p-5 rounded-md", getSentimentStyles(details?.fundamental?.signal))}>
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-2">Fundamental</div>
                                    <div className={clsx("font-display italic text-subhead leading-none lnum", getSignalColor(details?.fundamental?.signal))}>{details?.fundamental?.signal}</div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-2">balance sheet quality</div>
                                </div>
                                <div className={clsx("p-5 rounded-md", getSentimentStyles(details?.risk?.bear_case_probability > 50 ? 'WEAK' : 'STRONG'))}>
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-2">Risk</div>
                                    <div className={clsx("font-display italic text-subhead leading-none lnum", details?.risk?.bear_case_probability > 50 ? "text-bear-emphasis" : "text-bull-emphasis")}>
                                        {details?.risk?.bear_case_probability}<span className="text-ink-tertiary text-lead">%</span>
                                    </div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-2">downside probability</div>
                                </div>
                                <div className={clsx("p-5 rounded-md", getSentimentStyles(
                                    details?.quant?.valuation_verdict?.verdict === 'CHEAP' || details?.quant?.valuation_verdict?.verdict === 'EXTREMELY_CHEAP' ? 'STRONG' :
                                    details?.quant?.valuation_verdict?.verdict === 'PRICED_FOR_PERFECTION' ? 'WEAK' :
                                    details?.quant?.valuation_score ?? 'NEUTRAL'
                                ))}>
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-2">Valuation</div>
                                    {details?.quant?.valuation_verdict ? (
                                        <ValuationVerdictBadge data={details.quant.valuation_verdict} size="sm" />
                                    ) : (
                                        <div className="font-display italic text-subhead text-info-emphasis leading-none lnum">
                                            {details?.quant?.valuation_score}<span className="text-ink-tertiary text-lead">/10</span>
                                        </div>
                                    )}
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-2">vs. discounted cash flow</div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* QUANT TAB SPECIFIC RENDERER */}
                {activeTab === 'quant' && details?.quant && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                        {/* Headline article */}
                        <article className={clsx("p-6 rounded-md", getSentimentStyles(
                            details.quant.valuation_verdict?.verdict === 'CHEAP' || details.quant.valuation_verdict?.verdict === 'EXTREMELY_CHEAP' ? 'STRONG' :
                            details.quant.valuation_verdict?.verdict === 'PRICED_FOR_PERFECTION' ? 'WEAK' :
                            details.quant.valuation_score ?? 'NEUTRAL'
                        ))}>
                            <div className="flex items-baseline justify-between gap-4 mb-1">
                                <span className="kicker">Quantitative Analysis</span>
                                <div className="flex items-baseline gap-6 text-right">
                                    <div>
                                        <div className={clsx("font-display italic text-subhead leading-none lnum", getSignalColor(details.quant.growth_score > 7 ? 'STRONG' : details.quant.growth_score < 4 ? 'WEAK' : 'NEUTRAL'))}>
                                            {details.quant.growth_score}<span className="text-ink-tertiary text-body">/10</span>
                                        </div>
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mt-1">Growth</div>
                                    </div>
                                    <div>
                                        <div className={clsx("font-display italic text-subhead leading-none lnum", getSignalColor(details.quant.financial_health_score > 7 ? 'STRONG' : details.quant.financial_health_score < 4 ? 'WEAK' : 'NEUTRAL'))}>
                                            {details.quant.financial_health_score}<span className="text-ink-tertiary text-body">/10</span>
                                        </div>
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mt-1">Health</div>
                                    </div>
                                </div>
                            </div>
                            <hr className="rule-h mt-2 mb-5" />

                            {details.quant.valuation_verdict && (
                                <div className="mb-5">
                                    <ValuationVerdictBadge data={details.quant.valuation_verdict} size="lg" />
                                </div>
                            )}

                            <ExpandableProse text={details.quant.summary} />
                        </article>

                        {/* Reverse DCF */}
                        {details.quant.reverse_dcf && (
                            <section>
                                <span className="kicker">Reverse DCF · Implied Growth</span>
                                <hr className="rule-h mt-2 mb-4" />
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div className="card-flat p-5">
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Implied CAGR</div>
                                        <div className={clsx("font-mono text-xl mt-1.5 lnum tabular-nums",
                                            details.quant.reverse_dcf.implied_revenue_cagr > 50 ? "text-bear-emphasis" :
                                            details.quant.reverse_dcf.implied_revenue_cagr > 25 ? "text-warn-emphasis" : "text-bull-emphasis"
                                        )}>
                                            {details.quant.reverse_dcf.implied_revenue_cagr.toFixed(1)}%
                                        </div>
                                        <div className="font-serif italic text-caption text-ink-tertiary mt-1">priced into stock</div>
                                    </div>
                                    <div className="card-flat p-5">
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">WACC</div>
                                        <div className="font-mono text-xl text-ink mt-1.5 lnum tabular-nums">{details.quant.reverse_dcf.wacc_used.toFixed(1)}%</div>
                                        <div className="font-serif italic text-caption text-ink-tertiary mt-1">cost of capital</div>
                                    </div>
                                    <div className="card-flat p-5">
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Risk-Free Rate</div>
                                        <div className="font-mono text-xl text-ink mt-1.5 lnum tabular-nums">{details.quant.reverse_dcf.risk_free_rate.toFixed(1)}%</div>
                                        <div className="font-serif italic text-caption text-ink-tertiary mt-1">10-yr treasury</div>
                                    </div>
                                    <div className="card-flat p-5">
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Beta</div>
                                        <div className="font-mono text-xl text-ink mt-1.5 lnum tabular-nums">{details.quant.reverse_dcf.beta.toFixed(2)}</div>
                                        <div className="font-serif italic text-caption text-ink-tertiary mt-1">vs. market</div>
                                    </div>
                                </div>
                                {details.quant.reverse_dcf.is_edge_case && details.quant.reverse_dcf.edge_case_note && (
                                    <div className="mt-3 p-4 bg-warn-subtle border-l-4 border-l-warn-emphasis rounded-md font-serif italic text-body-sm text-warn-emphasis shadow-elev-1">
                                        {details.quant.reverse_dcf.edge_case_note}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* Monte Carlo */}
                        {details.quant.monte_carlo && (
                            <section>
                                <div className="flex items-baseline justify-between mb-2">
                                    <span className="kicker">Monte Carlo Distribution</span>
                                    <span className="font-mono text-caption text-ink-tertiary tabular-nums lnum">
                                        {details.quant.monte_carlo.num_simulations?.toLocaleString() || '10,000'} sims
                                    </span>
                                </div>
                                <hr className="rule-h mb-4" />
                                <div className="card-flat p-6">
                                    <MonteCarloChart data={details.quant.monte_carlo} />
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-5">
                                        <div className="border-t border-rule pt-3">
                                            <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Margin of Safety</div>
                                            <div className={clsx("font-mono text-xl mt-1 lnum tabular-nums",
                                                details.quant.monte_carlo.margin_of_safety > 0 ? "text-bull-emphasis" : "text-bear-emphasis"
                                            )}>
                                                {details.quant.monte_carlo.margin_of_safety > 0 ? '+' : ''}{details.quant.monte_carlo.margin_of_safety.toFixed(1)}%
                                            </div>
                                        </div>
                                        <div className="border-t border-rule pt-3">
                                            <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Price Percentile</div>
                                            <div className="font-mono text-xl text-ink mt-1 lnum tabular-nums">
                                                {details.quant.monte_carlo.percentile_of_current_price.toFixed(0)}<span className="text-ink-tertiary text-body">th</span>
                                            </div>
                                        </div>
                                        <div className="border-t border-rule pt-3">
                                            <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Std. Deviation</div>
                                            <div className="font-mono text-xl text-ink mt-1 lnum tabular-nums">
                                                ${details.quant.monte_carlo.fair_value_std.toFixed(2)}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Key Metrics */}
                        {(() => {
                            const km = details.quant.key_metrics;
                            if (!km) return null;
                            const cells: Array<{ label: string; value: string; verdict: 'good' | 'neutral' | 'bad' }> =
                                Array.isArray(km)
                                    ? km.map((c: any) => ({
                                        label: String(c?.label ?? ''),
                                        value: String(c?.value ?? ''),
                                        verdict: (c?.verdict === 'good' || c?.verdict === 'bad') ? c.verdict : 'neutral',
                                    }))
                                    : Object.entries(km).map(([key, value]) => ({
                                        label: key.replace(/_/g, ' '),
                                        value: String(value),
                                        verdict: 'neutral' as const,
                                    }));
                            if (cells.length === 0) return null;
                            const cardClass = (v: 'good' | 'neutral' | 'bad') =>
                                v === 'good' ? 'bg-bull-subtle border-l-2 border-l-bull-emphasis'
                                    : v === 'bad' ? 'bg-bear-subtle border-l-2 border-l-bear-emphasis'
                                        : 'card-flat';
                            const valueClass = (v: 'good' | 'neutral' | 'bad') =>
                                v === 'good' ? 'text-bull-emphasis'
                                    : v === 'bad' ? 'text-bear-emphasis'
                                        : 'text-ink';
                            return (
                                <section>
                                    <span className="kicker">Key Data</span>
                                    <hr className="rule-h mt-2 mb-4" />
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                        {cells.map((cell, i) => (
                                            <div key={i} className={clsx("p-4 rounded-md", cardClass(cell.verdict))}>
                                                <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary truncate" title={cell.label}>{cell.label}</div>
                                                <div className={clsx("font-mono text-body-sm mt-1.5 truncate lnum tabular-nums", valueClass(cell.verdict))} title={cell.value}>{cell.value}</div>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            );
                        })()}
                    </motion.div>
                )}

                {/* RISK TAB — neutral editorial frame; bear color is reserved for genuinely alarming values */}
                {activeTab === 'risk' && details?.risk && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                        {/* Headline card */}
                        <article className="p-6 rounded-md bg-paper-raised shadow-elev-2 border-l-4 border-l-accent-emphasis">
                            <div className="flex items-baseline justify-between gap-6 mb-1">
                                <span className="kicker">Risk Assessment</span>
                                <span className={clsx(
                                    "font-mono text-caption tabular-nums px-3 py-1 rounded-sm border",
                                    details.risk.bear_case_probability > 50
                                        ? "bg-bear-subtle text-bear-emphasis border-bear-emphasis/40"
                                        : "bg-bull-subtle text-bull-emphasis border-bull-emphasis/40"
                                )}>
                                    Bear probability · {details.risk.bear_case_probability}%
                                </span>
                            </div>
                            <hr className="rule-h mt-2 mb-6" />

                            {/* Worst case — pull-quote in serif italic, brass left rule */}
                            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-x-8 gap-y-2 mb-2">
                                <span className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary md:pt-3 whitespace-nowrap">
                                    Worst Case
                                </span>
                                <blockquote className="font-display italic text-body-lg text-ink leading-snug border-l-2 border-accent-emphasis pl-5">
                                    “{details.risk.worst_case_scenario}”
                                </blockquote>
                            </div>
                        </article>

                        {/* Downside risks — editorial enumerated list */}
                        {details.risk.downside_risks?.length > 0 && (
                            <section>
                                <span className="kicker">Downside Risks</span>
                                <hr className="rule-h mt-2 mb-4" />
                                <ol className="divide-y divide-rule-faint border-y border-rule-faint">
                                    {details.risk.downside_risks.map((risk: string, i: number) => (
                                        <li key={i} className="flex items-baseline gap-5 py-4 px-1 hover:bg-paper-subtle/60 transition-colors duration-fast">
                                            <span className="font-mono text-caption text-ink-tertiary tabular-nums shrink-0 w-6">
                                                {String(i + 1).padStart(2, '0')}
                                            </span>
                                            <span className="font-serif text-body text-ink-secondary leading-relaxed">{risk}</span>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        )}

                        {/* Macro threats — editorial two-column grid */}
                        {details.risk.macro_threats && details.risk.macro_threats.length > 0 && (
                            <section>
                                <span className="kicker">Macro Threats</span>
                                <hr className="rule-h mt-2 mb-4" />
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-3">
                                    {details.risk.macro_threats.map((threat: string, i: number) => (
                                        <div key={i} className="flex items-baseline gap-3 py-2 border-b border-rule-faint">
                                            <ArrowDownRight className="w-3.5 h-3.5 text-warn-emphasis shrink-0 self-center" strokeWidth={1.75} />
                                            <span className="font-serif text-body-sm text-ink-secondary leading-relaxed">{threat}</span>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Forensic / fraud — this DOES warrant alarm color when present */}
                        {details.risk.fraud_risk && (
                            <section>
                                <span className="kicker">Forensic Note</span>
                                <hr className="rule-h mt-2 mb-4" />
                                <article className="p-6 rounded-md bg-bear-subtle border-l-4 border-l-bear-emphasis shadow-elev-1">
                                    <div className="flex items-baseline gap-2 mb-3">
                                        <Activity className="w-4 h-4 text-bear-emphasis self-center" strokeWidth={1.75} />
                                        <span className="font-display italic text-body-lg text-bear-emphasis leading-none">Fraud Signal</span>
                                    </div>
                                    <p className="font-serif text-body text-bear-emphasis/85 leading-relaxed">{details.risk.fraud_risk}</p>
                                </article>
                            </section>
                        )}
                    </motion.div>
                )}

                {/* TECHNICAL TAB SPECIFIC RENDERER */}
                {activeTab === 'technical' && details?.technical && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                        {/* Reasoning + trend signal */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <article className={clsx("md:col-span-2 p-6 rounded-md", getSentimentStyles(details.technical.signal))}>
                                <span className="kicker">Technical Analysis</span>
                                <hr className="rule-h mt-2 mb-5" />
                                <ExpandableProse text={details.technical.reasoning} />
                            </article>
                            <div className="p-5 rounded-md card-flat flex flex-col">
                                <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-4">Trend Signal</div>
                                {/* Editorial 3-position indicator — typeset row + marker under the active state */}
                                {(() => {
                                    const sig = details.technical.signal;
                                    const positions: Array<{ key: string; label: string; tone: string }> = [
                                        { key: 'SELL', label: 'Sell', tone: 'text-bear-emphasis' },
                                        { key: 'HOLD', label: 'Hold', tone: 'text-warn-emphasis' },
                                        { key: 'BUY',  label: 'Buy',  tone: 'text-bull-emphasis' },
                                    ];
                                    return (
                                        <>
                                            <div className="grid grid-cols-3 text-center">
                                                {positions.map((p) => (
                                                    <div
                                                        key={p.key}
                                                        className={clsx(
                                                            "font-display italic transition-colors",
                                                            sig === p.key ? `${p.tone} text-subhead` : "text-ink-tertiary text-body opacity-50"
                                                        )}
                                                    >
                                                        {p.label}
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="grid grid-cols-3 items-center mt-2">
                                                {positions.map((p) => (
                                                    <div key={p.key} className="flex justify-center">
                                                        <span
                                                            className={clsx(
                                                                "block h-1 rounded-full transition-all",
                                                                sig === p.key
                                                                    ? p.key === 'SELL' ? 'w-10 bg-bear-emphasis'
                                                                    : p.key === 'BUY'  ? 'w-10 bg-bull-emphasis'
                                                                    : 'w-10 bg-warn-emphasis'
                                                                    : 'w-6 bg-rule-faint'
                                                            )}
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="text-center font-mono text-caption text-ink-tertiary mt-3 tabular-nums">
                                                Confidence {(details.technical.confidence * 100).toFixed(0)}%
                                            </div>
                                        </>
                                    );
                                })()}

                                {/* Key indicators — inline density */}
                                <div className="mt-5 pt-4 border-t border-rule-faint flex-1 space-y-2.5">
                                    <div className="flex justify-between items-baseline">
                                        <span className="font-sans text-micro tracking-[0.15em] uppercase text-ink-tertiary">Price</span>
                                        <span className="font-mono text-body-sm text-ink tabular-nums">${details.technical.metrics.current_price?.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between items-baseline">
                                        <span className="font-sans text-micro tracking-[0.15em] uppercase text-ink-tertiary">Trend</span>
                                        <span className={clsx("font-mono text-body-sm tabular-nums", details.technical.metrics.trend === 'Uptrend' ? "text-bull-emphasis" : "text-bear-emphasis")}>{details.technical.metrics.trend ?? 'N/A'}</span>
                                    </div>
                                    <div className="flex justify-between items-baseline">
                                        <span className="font-sans text-micro tracking-[0.15em] uppercase text-ink-tertiary">RSI 14</span>
                                        <span className={clsx("font-mono text-body-sm tabular-nums", (details.technical.metrics.rsi > 70 || details.technical.metrics.rsi < 30) ? "text-warn-emphasis" : "text-ink")}>{details.technical.metrics.rsi?.toFixed(1) ?? 'N/A'}</span>
                                    </div>
                                    <div className="flex justify-between items-baseline">
                                        <span className="font-sans text-micro tracking-[0.15em] uppercase text-ink-tertiary">MACD</span>
                                        <span className={clsx("font-mono text-body-sm tabular-nums", details.technical.metrics.macd_signal === 'Bullish' ? "text-bull-emphasis" : details.technical.metrics.macd_signal === 'Bearish' ? "text-bear-emphasis" : "text-warn-emphasis")}>{details.technical.metrics.macd_signal ?? 'N/A'}</span>
                                    </div>
                                    {typeof details.technical.metrics.relative_volume !== 'undefined' && (
                                        <div className="flex justify-between items-baseline">
                                            <span className="font-sans text-micro tracking-[0.15em] uppercase text-ink-tertiary">RVOL</span>
                                            <span className="font-mono text-body-sm text-ink tabular-nums">{Number(details.technical.metrics.relative_volume).toFixed(2)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Indicators */}
                        <section>
                            <span className="kicker">Indicators</span>
                            <hr className="rule-h mt-2 mb-4" />
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="card-flat p-5">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Current Price</div>
                                    <div className="font-mono text-2xl text-ink mt-2 lnum tabular-nums">${details.technical.metrics.current_price?.toFixed(2)}</div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-2">
                                        Trend&nbsp;
                                        <span className={details.technical.metrics.trend === 'Uptrend' ? "text-bull-emphasis not-italic font-semibold" : "text-bear-emphasis not-italic font-semibold"}>
                                            {details.technical.metrics.trend}
                                        </span>
                                    </div>
                                </div>

                                <div className="card-flat p-5">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary flex justify-between">
                                        <span>RSI (14)</span>
                                        <span className={clsx("normal-case tracking-normal font-serif italic", (details.technical.metrics.rsi > 70 || details.technical.metrics.rsi < 30) ? "text-warn-emphasis" : "text-ink-secondary")}>
                                            {details.technical.metrics.rsi > 70 ? "Overbought" : details.technical.metrics.rsi < 30 ? "Oversold" : "Neutral"}
                                        </span>
                                    </div>
                                    <div className="font-mono text-2xl text-ink mt-2 lnum tabular-nums">{details.technical.metrics.rsi?.toFixed(1) || "N/A"}</div>
                                    <div className="w-full h-1.5 bg-paper-sunk rounded-full mt-3 overflow-hidden relative">
                                        <div className="absolute top-0 bottom-0 w-full flex">
                                            <div className="w-[30%] bg-bull-subtle"></div>
                                            <div className="w-[40%] bg-paper-subtle"></div>
                                            <div className="w-[30%] bg-bear-subtle"></div>
                                        </div>
                                        <div
                                            className="h-full w-0.5 bg-ink absolute top-0"
                                            style={{ left: `${Math.min(Math.max(details.technical.metrics.rsi || 50, 0), 100)}%` }}
                                        ></div>
                                    </div>
                                </div>

                                <div className="card-flat p-5">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">MACD Signal</div>
                                    <div className={clsx("font-display italic text-subhead leading-none mt-2",
                                        details.technical.metrics.macd_signal === 'Bullish' ? "text-bull-emphasis" :
                                            details.technical.metrics.macd_signal === 'Bearish' ? "text-bear-emphasis" : "text-warn-emphasis")}>
                                        {details.technical.metrics.macd_signal || "N/A"}
                                    </div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-2">momentum indicator</div>
                                </div>

                                <div className="card-flat p-5">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Volume Intensity</div>
                                    <div className="font-display italic text-subhead text-ink leading-none mt-2">{details.technical.metrics.volume_analysis || "Neutral"}</div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-2">relative volume</div>
                                </div>
                            </div>
                        </section>

                        {/* Moving averages */}
                        {details.technical.metrics.moving_average_signals && Object.keys(details.technical.metrics.moving_average_signals).length > 0 && (
                            <section>
                                <span className="kicker">Moving Averages</span>
                                <hr className="rule-h mt-2 mb-4" />
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {Object.entries(details.technical.metrics.moving_average_signals).map(([ma, signal]: [string, any]) => (
                                        <div key={ma} className="flex items-baseline justify-between p-4 card-flat">
                                            <span className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">{ma.replace('_', ' ')}</span>
                                            <span className={clsx("flex items-center gap-1.5 font-display italic text-body",
                                                signal === 'Bullish' ? "text-bull-emphasis" : signal === 'Bearish' ? "text-bear-emphasis" : "text-warn-emphasis"
                                            )}>
                                                {signal === 'Bullish' ? <ArrowUpRight className="w-3.5 h-3.5" /> :
                                                    signal === 'Bearish' ? <ArrowDownRight className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                                                {signal}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Support / resistance / current price — editorial price ladder */}
                        <section>
                            <span className="kicker">Key Levels</span>
                            <hr className="rule-h mt-2 mb-4" />
                            <div className="card-flat p-8 relative">
                                <div className="relative h-24 w-full flex items-center">
                                    <div className="absolute w-full h-px bg-rule"></div>

                                    {details.technical.metrics.support_level && (
                                        <div className="absolute flex flex-col items-center top-1/2 mt-3" style={{ left: '15%', transform: 'translateX(-50%)' }}>
                                            <div className="w-1.5 h-1.5 bg-bull-emphasis rounded-full mb-1.5"></div>
                                            <div className="font-mono text-caption text-bull-emphasis tabular-nums">${details.technical.metrics.support_level}</div>
                                            <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mt-1">Support</div>
                                        </div>
                                    )}

                                    <div className="absolute flex flex-col-reverse items-center z-10 bottom-1/2 mb-3" style={{
                                        left: `${details.technical.metrics.support_level && details.technical.metrics.resistance_level
                                            ? Math.max(0, Math.min(100, 15 + ((details.technical.metrics.current_price - details.technical.metrics.support_level) / (details.technical.metrics.resistance_level - details.technical.metrics.support_level)) * 70))
                                            : 50
                                            }%`,
                                        transform: 'translateX(-50%)'
                                    }}>
                                        <div className="w-3 h-3 bg-ink rounded-full border-2 border-paper-raised mt-1 shadow-elev-1"></div>
                                        <div className="font-mono text-body-sm text-ink tabular-nums">${details.technical.metrics.current_price}</div>
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-1">Current</div>
                                    </div>

                                    {details.technical.metrics.resistance_level && (
                                        <div className="absolute flex flex-col items-center top-1/2 mt-3" style={{ left: '85%', transform: 'translateX(-50%)' }}>
                                            <div className="w-1.5 h-1.5 bg-bear-emphasis rounded-full mb-1.5"></div>
                                            <div className="font-mono text-caption text-bear-emphasis tabular-nums">${details.technical.metrics.resistance_level}</div>
                                            <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mt-1">Resistance</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </section>
                    </motion.div>
                )}

                {/* FUNDAMENTAL TAB SPECIFIC RENDERER */}
                {activeTab === 'fundamental' && details?.fundamental && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <article className={clsx("lg:col-span-2 p-6 rounded-md flex flex-col", getSentimentStyles(details.fundamental.signal))}>
                                <div className="flex items-baseline justify-between gap-4 mb-1">
                                    <span className="kicker">Fundamental Analysis</span>
                                    <span className={clsx("font-display italic text-body", getSignalColor(details.fundamental.signal))}>
                                        {details.fundamental.signal}
                                    </span>
                                </div>
                                <hr className="rule-h mt-2 mb-5" />
                                <ExpandableProse text={details.fundamental.reasoning} />
                            </article>

                            <div className="lg:col-span-1 p-5 rounded-md card-flat flex flex-col">
                                <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-3 text-center">Quality Profile</div>
                                <div className="h-44 w-full relative">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={getRadarData(details)}>
                                            <PolarGrid stroke={CHART.rule} />
                                            <PolarAngleAxis dataKey="subject" tick={{ fill: CHART.inkTertiary, fontSize: 10, fontFamily: 'Inter, system-ui, sans-serif' }} />
                                            <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                                            <Radar
                                                name="Fundamentals"
                                                dataKey="A"
                                                stroke={CHART.accent}
                                                strokeWidth={1.75}
                                                fill={CHART.accent}
                                                fillOpacity={0.18}
                                            />
                                        </RadarChart>
                                    </ResponsiveContainer>
                                </div>

                                <div className="mt-4 px-2 divide-y divide-rule-faint">
                                    {[
                                        { label: 'Health',    val: details.fundamental.details.financial_health,   good: 'Strong' },
                                        { label: 'Growth',    val: details.fundamental.details.growth_trajectory, good: 'Accelerating' },
                                        { label: 'Valuation', val: details.fundamental.details.valuation,          good: 'Undervalued', neutral: 'Fair' },
                                    ].map((row) => (
                                        <div key={row.label} className="flex items-baseline justify-between py-2.5">
                                            <span className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">{row.label}</span>
                                            <span className={clsx(
                                                "font-display italic text-body",
                                                row.val === row.good ? "text-bull-emphasis" :
                                                row.val === row.neutral ? "text-warn-emphasis" : "text-bear-emphasis"
                                            )}>
                                                {row.val}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Core ratios — editorial typeset table */}
                        <section>
                            <span className="kicker">Core Ratios</span>
                            <hr className="rule-h mt-2 mb-4" />
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                                {[
                                    { label: 'P/E',          value: details.fundamental.details.pe_ratio,         tone: details.fundamental.details.pe_ratio > 30 ? 'bear' : 'bull' },
                                    { label: 'P/B',          value: details.fundamental.details.pb_ratio,         tone: 'neutral' },
                                    { label: 'PEG',          value: details.fundamental.details.peg_ratio,        tone: details.fundamental.details.peg_ratio < 1.0 ? 'bull' : 'warn' },
                                    { label: 'Debt / Eq',    value: details.fundamental.details.debt_to_equity,   tone: 'neutral' },
                                    { label: 'Rev. Growth',  value: details.fundamental.details.revenue_growth ? `${details.fundamental.details.revenue_growth}%` : null, tone: 'bull' },
                                    { label: 'Profit Mgn.',  value: details.fundamental.details.profit_margin ? `${details.fundamental.details.profit_margin}%` : null,    tone: 'bull' },
                                ].map((m) => (
                                    <div key={m.label} className="card-flat p-4">
                                        <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">{m.label}</div>
                                        <div className={clsx("font-mono text-xl mt-1.5 lnum tabular-nums",
                                            m.tone === 'bull' ? "text-bull-emphasis" :
                                            m.tone === 'bear' ? "text-bear-emphasis" :
                                            m.tone === 'warn' ? "text-warn-emphasis" : "text-ink"
                                        )}>
                                            {m.value ?? "—"}
                                        </div>
                                    </div>
                                ))}
                                <div className="card-flat p-4">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Div. Yield</div>
                                    <div className="font-mono text-xl text-bull-emphasis mt-1.5 lnum tabular-nums">
                                        {details.fundamental.details.dividend_yield ? `${details.fundamental.details.dividend_yield}%` : "—"}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Forensic / efficiency keys — same family as core ratios */}
                        <section>
                            <span className="kicker">Forensic & Efficiency Keys</span>
                            <hr className="rule-h mt-2 mb-4" />
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                                {/* ROCE */}
                                <div className="card-flat p-5 border-l-2 border-l-accent-emphasis">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-accent-emphasis">ROCE</div>
                                    <div className={clsx("font-mono text-xl mt-1.5 lnum tabular-nums",
                                        (details.fundamental.details.return_on_capital_employed > 10) ? "text-bull-emphasis" : "text-ink-secondary"
                                    )}>
                                        {details.fundamental.details.return_on_capital_employed ? `${(details.fundamental.details.return_on_capital_employed * 100).toFixed(2)}%` : "—"}
                                    </div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-1">return on capital</div>
                                </div>

                                {/* Altman Z */}
                                <div className={clsx("p-5 rounded-md shadow-elev-1 border-l-2",
                                    details.fundamental.details.altman_z_score > 3 ? "bg-bull-subtle border-l-bull-emphasis" :
                                    details.fundamental.details.altman_z_score < 1.8 ? "bg-bear-subtle border-l-bear-emphasis" :
                                    "bg-paper-raised border-l-warn-emphasis"
                                )}>
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Altman&nbsp;Z</div>
                                    <div className={clsx("font-mono text-xl mt-1.5 lnum tabular-nums",
                                        details.fundamental.details.altman_z_score > 3 ? "text-bull-emphasis" :
                                        details.fundamental.details.altman_z_score < 1.8 ? "text-bear-emphasis" : "text-warn-emphasis"
                                    )}>
                                        {details.fundamental.details.altman_z_score || "—"}
                                    </div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-1">
                                        {details.fundamental.details.altman_z_score > 3 ? "safe zone" :
                                            details.fundamental.details.altman_z_score < 1.8 ? "distress risk" : "grey zone"}
                                    </div>
                                </div>

                                {/* Beneish M */}
                                <div className={clsx("p-5 rounded-md shadow-elev-1 border-l-2",
                                    details.fundamental.details.beneish_m_score < -1.78 ? "bg-bull-subtle border-l-bull-emphasis" :
                                    "bg-bear-subtle border-l-bear-emphasis"
                                )}>
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Beneish&nbsp;M</div>
                                    <div className={clsx("font-mono text-xl mt-1.5 lnum tabular-nums",
                                        details.fundamental.details.beneish_m_score < -1.78 ? "text-bull-emphasis" : "text-bear-emphasis"
                                    )}>
                                        {details.fundamental.details.beneish_m_score || "—"}
                                    </div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-1">
                                        {details.fundamental.details.beneish_m_score < -1.78 ? "unlikely fraud" : "check accruals"}
                                    </div>
                                </div>

                                {/* Interest Coverage */}
                                <div className="card-flat p-5">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">Interest&nbsp;Cov.</div>
                                    <div className={clsx("font-mono text-xl mt-1.5 lnum tabular-nums",
                                        (details.fundamental.details.interest_coverage > 5) ? "text-bull-emphasis" :
                                        (details.fundamental.details.interest_coverage < 1.5) ? "text-bear-emphasis" : "text-ink"
                                    )}>
                                        {details.fundamental.details.interest_coverage ? `${details.fundamental.details.interest_coverage}×` : "—"}
                                    </div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-1">debt service safety</div>
                                </div>

                                {/* DSI */}
                                <div className="card-flat p-5">
                                    <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">DSI</div>
                                    <div className="font-mono text-xl text-ink mt-1.5 lnum tabular-nums">
                                        {details.fundamental.details.days_sales_in_inventory ? Math.round(details.fundamental.details.days_sales_in_inventory) : "—"}
                                    </div>
                                    <div className="font-serif italic text-caption text-ink-tertiary mt-1">days sales in inventory</div>
                                </div>
                            </div>
                        </section>

                    </motion.div>
                )}

                {/* STANDARD RENDERER FOR OTHER TABS (Sector, Management) */}
                {activeTab !== 'summary' && activeTab !== 'logs' && activeTab !== 'quant' && activeTab !== 'risk' && activeTab !== 'technical' && activeTab !== 'fundamental' && details && details[activeTab] && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                        <article className={clsx("p-6 rounded-md", getSentimentStyles(details[activeTab].signal))}>
                            <div className="flex items-baseline justify-between gap-4 mb-1">
                                <span className="kicker">{activeTab} Analysis</span>
                                <span className={clsx("font-display italic text-body", getSignalColor(details[activeTab].signal))}>
                                    {details[activeTab].signal}
                                </span>
                            </div>
                            <hr className="rule-h mt-2 mb-5" />
                            <ExpandableProse text={details[activeTab].reasoning || details[activeTab].summary || "No detailed reasoning provided."} />
                        </article>

                        {details[activeTab].metrics && (
                            <section>
                                <span className="kicker">Key Metrics</span>
                                <hr className="rule-h mt-2 mb-4" />
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {Object.entries(details[activeTab].metrics).map(([key, value]) => {
                                        const isLongText = String(value).length > 20;
                                        const isNumber = /^[\d$+-]/.test(String(value));
                                        return (
                                            <div key={key} className="card-flat p-5">
                                                <div className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-2">
                                                    {key.replace(/_/g, ' ')}
                                                </div>
                                                <div className={clsx(
                                                    "text-ink leading-relaxed",
                                                    isNumber ? "font-mono text-xl lnum tabular-nums" :
                                                    isLongText ? "font-serif text-body-sm" :
                                                    "font-display italic text-lead"
                                                )}>
                                                    {String(value)}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        )}

                        {activeTab === 'management' && details.management.risks && (
                            <section>
                                <span className="kicker">Identified Risks</span>
                                <hr className="rule-h mt-2 mb-4" />
                                <ol className="divide-y divide-rule-faint border-y border-rule-faint">
                                    {details.management.risks.map((r: string, i: number) => (
                                        <li key={i} className="flex items-baseline gap-5 py-4 px-1">
                                            <span className="font-mono text-caption text-ink-tertiary tabular-nums shrink-0 w-6">
                                                {String(i + 1).padStart(2, '0')}
                                            </span>
                                            <span className="font-serif text-body text-ink-secondary leading-relaxed">{r}</span>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        )}
                    </motion.div>
                )}
            </div>

            {/* Selection Tooltip */}
            <AnimatePresence>
                {selectionTooltip && (
                    <motion.button
                        initial={{ opacity: 0, scale: 0.8, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        id="ask-ai-tooltip"
                        onClick={handleAskAI}
                        style={{ top: selectionTooltip.y, left: selectionTooltip.x }}
                        className="fixed z-[100] transform -translate-x-1/2 -translate-y-full mb-2 bg-ink text-ink-inverse text-xs font-bold px-3 py-1.5 rounded-full shadow-elev-2 flex items-center gap-1 hover:bg-ink-secondary hover:scale-105 transition-all"
                    >
                        <Sparkles className="w-3 h-3" />
                        Ask AI
                    </motion.button>
                )}
            </AnimatePresence>

            {/* Chat Widget */}
            <ChatWidget
                sessionId={sessionId} // This is the user session ID (client side)
                reportId={data.id}    // This is the backend Report ID
                activeTab={activeTab}
                initialContext={chatContext}
                onCloseSelection={() => setChatContext(undefined)}
            />
        </div>
    );
};

export default Dashboard;
