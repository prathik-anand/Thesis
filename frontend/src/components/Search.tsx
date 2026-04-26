import React, { useState, useEffect, useRef } from 'react';
import { Search as SearchIcon, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getTickers } from '../api';

interface SearchProps {
    onSearch: (ticker: string) => void;
    loading: boolean;
}

interface Ticker {
    ticker: string;
    company_name: string;
    sector: string;
    exchange: string;
}

const CACHE_KEY = 'thesis_tickers';
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

const Search: React.FC<SearchProps> = ({ onSearch, loading }) => {
    const [query, setQuery] = useState('');
    const [tickers, setTickers] = useState<Ticker[]>([]);
    const [suggestions, setSuggestions] = useState<Ticker[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const loadTickers = async () => {
            const cached = localStorage.getItem(CACHE_KEY);
            if (cached) {
                const { data, timestamp } = JSON.parse(cached);
                if (Date.now() - timestamp < CACHE_DURATION) {
                    setTickers(data);
                    return;
                }
            }

            try {
                const data = await getTickers();
                setTickers(data);
                localStorage.setItem(CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }));
            } catch (error) {
                console.error("Failed to load tickers:", error);
            }
        };
        loadTickers();
    }, []);

    useEffect(() => {
        if (!query) {
            setSuggestions([]);
            return;
        }
        const lowerQuery = query.toLowerCase();
        const filtered = tickers.filter(t =>
            (t.ticker ?? '').toLowerCase().includes(lowerQuery) ||
            (t.company_name ?? '').toLowerCase().includes(lowerQuery)
        ).slice(0, 5);
        setSuggestions(filtered);
    }, [query, tickers]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (query.trim()) {
            onSearch(query.toUpperCase().split(' - ')[0]);
            setShowSuggestions(false);
        }
    };

    const handleSelect = (ticker: Ticker) => {
        setQuery(ticker.ticker);
        onSearch(ticker.ticker);
        setShowSuggestions(false);
    };

    const popular = [
        { ticker: 'AAPL', name: 'Apple Inc.',         sector: 'Technology'         },
        { ticker: 'TSLA', name: 'Tesla, Inc.',        sector: 'Auto / EV'          },
        { ticker: 'NVDA', name: 'NVIDIA Corp.',       sector: 'Semiconductors'     },
        { ticker: 'MSFT', name: 'Microsoft Corp.',    sector: 'Cloud / Software'   },
    ];

    const today = new Date().toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    return (
        <div className="w-full px-6">
            <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32 }}
                className="w-full max-w-5xl mx-auto"
            >
                {/* Hero column + sidebar grid (editorial broadsheet layout) */}
                <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-12 lg:gap-16 items-start">
                    {/* Lead column */}
                    <div>
                        <div className="font-sans text-micro tracking-[0.22em] uppercase text-accent-emphasis mb-5">
                            + Issue Brief — {today}
                        </div>

                        <h1 className="font-display italic text-display text-ink leading-[0.95] mb-6">
                            Thesis<span className="text-accent-emphasis">.</span>
                        </h1>

                        <p className="font-serif text-body-lg text-ink-secondary leading-relaxed max-w-prose mb-10">
                            An autonomous investment committee — six specialized analysts that debate any ticker
                            and deliver an institutional-grade thesis in minutes. <em className="text-ink">Choose a ticker to begin.</em>
                        </p>

                        <div className="relative z-50" ref={containerRef}>
                            <form onSubmit={handleSubmit}>
                                <div className="flex items-center bg-paper-raised border border-rule rounded-md shadow-elev-2 focus-within:border-rule-focus focus-within:ring-1 focus-within:ring-rule-focus transition-colors duration-base ease-standard">
                                    <SearchIcon className="ml-4 text-ink-tertiary w-5 h-5" strokeWidth={1.75} />
                                    <input
                                        type="text"
                                        placeholder="Search Ticker (e.g. AAPL)..."
                                        className="flex-1 px-4 h-14 bg-transparent border-none outline-none font-mono text-body uppercase tracking-wide text-ink placeholder:font-serif placeholder:normal-case placeholder:text-ink-tertiary placeholder:tracking-normal placeholder:italic"
                                        value={query}
                                        onChange={(e) => {
                                            setQuery(e.target.value);
                                            setShowSuggestions(true);
                                        }}
                                        onFocus={() => setShowSuggestions(true)}
                                        disabled={loading}
                                    />
                                    <button
                                        type="submit"
                                        disabled={loading || !query}
                                        className="m-1.5 px-6 h-11 bg-ink text-ink-inverse rounded-md font-sans text-chrome font-medium hover:bg-ink-secondary transition-colors duration-base ease-standard disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center min-w-[100px]"
                                    >
                                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Analyze →'}
                                    </button>
                                </div>
                            </form>

                            <AnimatePresence>
                                {showSuggestions && suggestions.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -6 }}
                                        transition={{ duration: 0.18 }}
                                        className="absolute top-full left-0 right-0 mt-2 bg-paper-raised border border-rule rounded-md shadow-elev-3 overflow-hidden text-left"
                                    >
                                        {suggestions.map((ticker) => (
                                            <button
                                                type="button"
                                                key={ticker.ticker}
                                                className="w-full flex items-center justify-between px-5 py-3 hover:bg-paper-subtle cursor-pointer transition-colors duration-fast border-b border-rule-faint last:border-0"
                                                onClick={() => handleSelect(ticker)}
                                            >
                                                <span className="flex flex-col text-left">
                                                    <span className="font-mono text-body text-ink">{ticker.ticker}</span>
                                                    <span className="font-serif italic text-caption text-ink-tertiary">
                                                        {ticker.company_name} · {ticker.sector}
                                                    </span>
                                                </span>
                                                <span className="font-sans text-micro tracking-[0.15em] uppercase text-ink-tertiary">
                                                    {ticker.exchange}
                                                </span>
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Quick-select tickers */}
                        <div className="mt-6 flex flex-wrap items-baseline gap-2">
                            <span className="font-serif italic text-caption text-ink-tertiary mr-1">Try —</span>
                            {popular.map(t => (
                                <button
                                    key={t.ticker}
                                    onClick={() => { setQuery(t.ticker); onSearch(t.ticker); }}
                                    className="font-mono text-caption px-3 py-1.5 rounded-sm bg-paper-raised border border-rule-faint text-ink hover:bg-accent-subtle hover:text-accent-emphasis hover:border-accent-emphasis transition-colors duration-fast tabular-nums"
                                >
                                    {t.ticker}
                                </button>
                            ))}
                        </div>

                        {/* Procedural marginalia: how it works in three beats */}
                        <div className="mt-12 grid grid-cols-3 gap-6 max-w-2xl">
                            {[
                                { n: 'I',   label: 'Research',  copy: 'Six analysts gather price action, financials, sector signals, and news.' },
                                { n: 'II',  label: 'Debate',    copy: 'A risk gate vetoes; a portfolio manager arbitrates the dissent.' },
                                { n: 'III', label: 'Verdict',   copy: 'You receive a thesis, a verdict, and a confidence score — in minutes.' },
                            ].map((step) => (
                                <div key={step.n} className="border-t border-rule pt-3">
                                    <div className="flex items-baseline gap-2 mb-1.5">
                                        <span className="font-display italic text-lead text-accent-emphasis leading-none">{step.n}</span>
                                        <span className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">{step.label}</span>
                                    </div>
                                    <p className="font-serif text-caption text-ink-secondary leading-snug">{step.copy}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Sidebar: today's brief reference card */}
                    <aside className="card-raised overflow-hidden">
                        <div className="px-6 py-4 border-b border-rule flex items-baseline justify-between bg-paper-subtle">
                            <span className="font-sans text-micro tracking-[0.2em] uppercase text-ink-tertiary">
                                The Investment Committee
                            </span>
                            <span className="font-mono text-caption text-ink-tertiary tabular-nums">
                                07 agents
                            </span>
                        </div>
                        <ul>
                            {[
                                { n: '01', label: 'Technical',     desc: 'Trend, momentum, key levels' },
                                { n: '02', label: 'Fundamental',   desc: 'Ratios, growth, balance sheet' },
                                { n: '03', label: 'Sector',        desc: 'Industry tides, peer ranking' },
                                { n: '04', label: 'Management',    desc: 'Governance, capital allocation' },
                                { n: '05', label: 'Quant',         desc: 'DCF, Monte Carlo, valuation' },
                                { n: '06', label: 'Risk',          desc: 'Veto gate, downside scenarios' },
                                { n: '07', label: 'Portfolio Mgr', desc: 'Synthesizes the verdict' },
                            ].map((a) => (
                                <li
                                    key={a.n}
                                    className="flex items-baseline justify-between px-6 py-3 border-b border-rule-faint last:border-0 hover:bg-paper-subtle transition-colors duration-fast"
                                >
                                    <span className="flex items-baseline gap-4">
                                        <span className="font-mono text-caption text-ink-tertiary tabular-nums">{a.n}</span>
                                        <span className="font-serif text-body text-ink">{a.label}</span>
                                    </span>
                                    <span className="font-serif italic text-caption text-ink-tertiary text-right">
                                        {a.desc}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <div className="px-6 py-3 border-t border-rule bg-paper-subtle flex items-center justify-between">
                            <span className="font-sans text-micro tracking-[0.18em] uppercase text-accent-emphasis">
                                + Quorum required
                            </span>
                            <span className="font-mono text-caption text-ink-tertiary tabular-nums">
                                pipeline · 4&thinsp;–&thinsp;6 min
                            </span>
                        </div>
                    </aside>
                </div>
            </motion.div>
        </div>
    );
};

export default Search;
