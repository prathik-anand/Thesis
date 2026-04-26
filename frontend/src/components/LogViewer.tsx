import React, { useEffect, useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    Brain,
    ChevronDown,
    ChevronRight,
    Terminal,
    Clock,
    Search,
    AlertCircle,
    Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { API_BASE_URL } from '../api';

interface LogEntry {
    type: 'tool' | 'thought' | 'info' | 'error' | 'lifecycle';
    timestamp: string;
    agent: string;
    message: string;
    content: string;
    args?: any;
    tool_name?: string;
}

const TOOL_TITLES: Record<string, string> = {
    'search_web': 'Web Search',
    'get_company_news': 'News Search',
    'search_market_trends': 'Market Trends',
    'get_financials': 'Financial Data',
    'get_price_history_stats': 'Price History',
    'param_extractor': 'Parameter Extraction',
    'search_governance_issues': 'Governance Check',
    'read_report': 'Reading Report',
    'get_stock_price': 'Stock Price',
    'tavily_search_results_json': 'Web Search (Tavily)',
    'google_finance': 'Google Finance',
    'yahoo_finance': 'Yahoo Finance'
};

interface LogViewerProps {
    sessionId: string;
    initialLogs?: LogEntry[];
    isProcessing?: boolean;
}

// --- Helper to format tool inputs human-readably ---
const formatToolInput = (args: any): string => {
    if (typeof args === 'string') return args;
    if (!args) return '';

    // Logic to make specific tools read better
    if (args.query) return `Searching for: "${args.query}"`;
    if (args.ticker) return `Analyzing ticker: ${args.ticker}`;
    if (args.url) return `Reading URL: ${args.url}`;

    // Fallback: Clean key-value pairs
    try {
        return Object.entries(args)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');
    } catch (e) {
        return JSON.stringify(args);
    }
};

const formatToolName = (name: string): string => {
    if (TOOL_TITLES[name]) return TOOL_TITLES[name];

    // Generic fallback: "get_valuation_ratio" -> "Get Valuation Ratio"
    return name
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
};

const ReasoningStep: React.FC<{ log: LogEntry }> = ({ log }) => {
    const isThought = log.type === 'thought';
    const isTool = log.type === 'tool';
    const isError = log.type === 'error';

    const [isOpen, setIsOpen] = useState(isThought || isTool);

    const railColor =
        log.type === 'lifecycle' && (log as any).phase ? 'border-l-warn-emphasis' :
        isThought ? 'border-l-info-emphasis' :
        isTool ? 'border-l-accent-emphasis' :
        isError ? 'border-l-bear-emphasis' :
        'border-l-rule';

    const iconTone =
        log.type === 'lifecycle' && (log as any).phase ? 'text-warn-emphasis' :
        isThought ? 'text-info-emphasis' :
        isTool ? 'text-accent-emphasis' :
        isError ? 'text-bear-emphasis' :
        'text-ink-tertiary';

    return (
        <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={clsx(
                "group relative border-l-2 pl-4 py-2 transition-colors duration-fast",
                railColor
            )}
        >
            <div
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-start gap-3 cursor-pointer select-none"
            >
                <div className={clsx("mt-0.5 p-1 rounded-sm", iconTone)}>
                    {log.type === 'lifecycle' && (log as any).phase ? <Activity className="w-4 h-4" /> :
                        isThought ? <Brain className="w-4 h-4" /> :
                        isTool ? <Search className="w-4 h-4" /> :
                            isError ? <AlertCircle className="w-4 h-4" /> :
                                <Activity className="w-4 h-4" />}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-4">
                        <span className="font-sans text-chrome-sm text-ink truncate">
                            <span className="font-mono text-caption text-ink-tertiary mr-2">[{log.agent}]</span>
                            {isTool && log.tool_name ? formatToolName(log.tool_name) : log.type.charAt(0).toUpperCase() + log.type.slice(1)}
                        </span>
                        <div className="flex items-center gap-2 text-micro text-ink-tertiary whitespace-nowrap font-mono tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>{log.timestamp}</span>
                            {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                        </div>
                    </div>
                </div>
            </div>

            {/* Expanded Content */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="mt-3 bg-paper border border-rule-faint rounded-sm overflow-hidden">
                            {isTool && log.args ? (
                                <div className="p-3 bg-paper-sunk font-mono text-caption text-ink-secondary break-all whitespace-pre-wrap border-l-2 border-l-accent-subtle">
                                    {formatToolInput(log.args)}
                                </div>
                            ) : (
                                <div className="p-4 text-body-sm text-ink-secondary leading-relaxed font-serif prose prose-sm max-w-none prose-p:leading-relaxed prose-p:text-ink-secondary prose-strong:text-ink prose-pre:bg-paper-sunk prose-pre:border prose-pre:border-rule-faint prose-pre:text-ink-secondary prose-code:text-accent-emphasis">
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                    >
                                        {(() => {
                                            const content = log.content;
                                            if (typeof content === 'object' && content !== null) {
                                                if ((content as any).reasoning) return (content as any).reasoning;
                                                return JSON.stringify(content, null, 2);
                                            }
                                            if (typeof content === 'string') {
                                                const trimmed = content.trim();
                                                if (trimmed.startsWith('{')) {
                                                    try {
                                                        const parsed = JSON.parse(trimmed);
                                                        if (parsed.reasoning) {
                                                            return parsed.reasoning;
                                                        }
                                                    } catch (e) { /* fall through */ }
                                                }
                                            }
                                            return content;
                                        })()}
                                    </ReactMarkdown>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

const LogViewer: React.FC<LogViewerProps> = ({ sessionId, initialLogs = [], isProcessing = false }) => {
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [isExpanded, setIsExpanded] = useState(true);
    const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
    const scrollRef = useRef<HTMLDivElement>(null);

    const tryParseLog = (logItem: any): LogEntry => {
        if (typeof logItem === 'object' && logItem !== null && 'type' in logItem) return logItem;
        if (typeof logItem === 'string') {
            try {
                const parsed = JSON.parse(logItem);
                if (parsed && typeof parsed === 'object' && 'type' in parsed) return parsed;
            } catch (e) { }
        }

        // Legacy/Fallback
        const logStr = String(logItem);
        let type: LogEntry['type'] = 'info';
        if (logStr.includes("Insight:")) type = 'thought';
        if (logStr.includes("Tool Usage:")) type = 'tool';
        if (logStr.includes("ERROR")) type = 'error';

        return {
            type,
            timestamp: new Date().toLocaleTimeString(),
            agent: "System",
            message: logStr,
            content: logStr.replace("Insight:", "").replace("Tool Usage:", "").trim() || logStr,
            tool_name: (logItem as any).tool_name
        };
    };

    useEffect(() => {
        if (initialLogs.length > 0) {
            setLogs(initialLogs.map(tryParseLog));
        }
    }, [initialLogs]);

    // SSE Connection
    useEffect(() => {
        if (!isProcessing || !sessionId) return;

        const eventSource = new EventSource(`${API_BASE_URL}/analysis/${sessionId}/stream`);
        eventSource.onmessage = (event) => {
            setLogs(prev => [...prev, tryParseLog(event.data)]);
        };
        eventSource.onerror = () => eventSource.close();
        return () => eventSource.close();
    }, [sessionId, isProcessing]);

    // Auto-scroll logic
    useEffect(() => {
        if (scrollRef.current && shouldAutoScroll) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [logs.length, shouldAutoScroll]);

    const handleScroll = () => {
        if (!scrollRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
        setShouldAutoScroll(isAtBottom);
    };

    return (
        <div className="mt-8 mb-12">
            {/* Editorial section header */}
            <div className="flex items-baseline justify-between mb-3">
                <div className="flex items-baseline gap-3">
                    <Brain className="w-4 h-4 text-accent-emphasis self-center" strokeWidth={1.75} />
                    <h3 className="font-display italic text-subhead text-ink leading-none">Reasoning Engine</h3>
                    {isProcessing && (
                        <span className="font-sans text-micro tracking-[0.18em] uppercase text-accent-emphasis flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-accent-emphasis animate-pulse" />
                            Live
                        </span>
                    )}
                </div>
                <span className="font-mono text-caption text-ink-tertiary tabular-nums">
                    {String(logs.length).padStart(3, '0')} steps
                </span>
            </div>
            <hr className="rule-h-strong mb-4" />

            {/* Editorial trace panel — bone paper, ink type, brass rules */}
            <div className="card-flat overflow-hidden">
                <div
                    className="flex items-center justify-between px-5 py-3 bg-paper-subtle border-b border-rule-faint cursor-pointer hover:bg-paper transition-colors duration-fast"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="flex items-center gap-3">
                        <Terminal className="w-4 h-4 text-accent-emphasis" strokeWidth={1.75} />
                        <span className="font-sans text-micro tracking-[0.2em] uppercase text-ink-secondary">Analysis Trace</span>
                    </div>
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-ink-tertiary" /> : <ChevronRight className="w-4 h-4 text-ink-tertiary" />}
                </div>

                <AnimatePresence>
                    {isExpanded && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                        >
                            <div
                                ref={scrollRef}
                                onScroll={handleScroll}
                                className="max-h-[500px] overflow-y-auto p-5 space-y-1 font-sans bg-paper-raised"
                            >
                                {logs.length === 0 ? (
                                    <div className="text-center py-12 font-serif italic text-caption text-ink-tertiary">
                                        Waiting for agent activity…
                                    </div>
                                ) : (
                                    logs.map((log, idx) => (
                                        <ReasoningStep
                                            key={idx}
                                            log={log}
                                        />
                                    ))
                                )}

                                {isProcessing && (
                                    <div className="pl-6 ml-2 border-l-2 border-dashed border-accent-subtle py-3 flex items-center gap-3">
                                        <span className="h-1.5 w-1.5 rounded-full bg-accent-emphasis animate-pulse" />
                                        <span className="font-serif italic text-caption text-ink-tertiary">Thinking…</span>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default LogViewer;
