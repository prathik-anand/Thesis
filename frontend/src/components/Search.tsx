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

    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] px-6">
            <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32 }}
                className="w-full max-w-xl text-center"
            >
                <div className="mb-10 space-y-4">
                    <div className="font-sans text-micro tracking-[0.22em] uppercase text-accent-emphasis">
                        + Issue Brief
                    </div>
                    <h1 className="font-display italic text-display text-ink">Thesis</h1>
                    <p className="font-serif text-body-lg text-ink-secondary">
                        AI-powered investment intelligence — choose a ticker to begin.
                    </p>
                </div>

                <div className="relative z-50" ref={containerRef}>
                    <form onSubmit={handleSubmit}>
                        <div className="flex items-center bg-paper-raised border border-rule rounded-md shadow-elev-1 focus-within:border-rule-focus focus-within:ring-1 focus-within:ring-rule-focus transition-colors duration-base ease-standard">
                            <SearchIcon className="ml-4 text-ink-tertiary w-5 h-5" strokeWidth={1.75} />
                            <input
                                type="text"
                                placeholder="Search Ticker (e.g. AAPL)..."
                                className="flex-1 px-4 h-12 bg-transparent border-none outline-none font-mono text-body uppercase tracking-wide text-ink placeholder:font-serif placeholder:normal-case placeholder:text-ink-tertiary placeholder:tracking-normal placeholder:italic"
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
                                className="m-1 px-5 h-10 bg-ink text-ink-inverse rounded-md font-sans text-chrome font-medium hover:bg-ink-secondary transition-colors duration-base ease-standard disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center min-w-[88px]"
                            >
                                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Analyze'}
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

                <div className="mt-10 flex flex-wrap items-baseline justify-center gap-2">
                    <span className="font-serif italic text-caption text-ink-tertiary mr-1">Popular —</span>
                    {['AAPL', 'TSLA', 'NVDA', 'MSFT'].map(t => (
                        <button
                            key={t}
                            onClick={() => { setQuery(t); onSearch(t); }}
                            className="font-mono text-caption px-2.5 py-1 rounded-sm bg-paper-subtle text-ink hover:bg-accent-subtle hover:text-accent-emphasis transition-colors duration-fast"
                        >
                            {t}
                        </button>
                    ))}
                </div>
            </motion.div>
        </div>
    );
};

export default Search;
