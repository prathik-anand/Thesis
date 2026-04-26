import { useState, useEffect } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Search from './components/Search';
import Dashboard from './components/Dashboard';
import LandingPage from './components/LandingPage';
import { triggerAnalysis } from './api';
import { formatRelativeTime } from './utils/formatRelativeTime';

const SIDEBAR_KEY = 'thesis_sidebar_collapsed';

function App() {
  const [isLaunched, setIsLaunched] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [history, setHistory] = useState<any[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem(SIDEBAR_KEY) === '1';
  });

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);

  // Initialize User Session ID (Lazy Initialization)
  const [userSessionId, _setUserSessionId] = useState<string | null>(() => {
    const key = 'thesis_user_id';
    let storedId = localStorage.getItem(key);
    if (!storedId) {
      storedId = crypto.randomUUID();
      localStorage.setItem(key, storedId);
    }
    return storedId;
  });

  // Fetch history logic
  const fetchHistory = async () => {
    if (userSessionId) {
      setHistoryLoading(true);
      try {
        const hist = await import('./api').then(m => m.getUserHistory(userSessionId));
        setHistory(hist);
      } catch (e) {
        console.error("Failed to load history", e);
      } finally {
        setHistoryLoading(false);
      }
    }
  };

  // Load history when userSessionId is available
  useEffect(() => {
    if (userSessionId) {
      fetchHistory();
    }
  }, [userSessionId]);

  const handleSearch = async (ticker: string) => {
    if (!userSessionId) return;
    setLoading(true);
    try {
      const result = await triggerAnalysis(ticker, userSessionId);
      setSessionId(result.id); // Backend now returns 'id'
      fetchHistory(); // Refresh history
    } catch (error) {
      console.error("Failed to start analysis:", error);
      alert("Failed to start analysis. Check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setSessionId(null);
    fetchHistory();
  };

  if (!isLaunched) {
    return <LandingPage onLaunch={() => setIsLaunched(true)} />;
  }

  return (
    <div className="min-h-screen h-screen bg-paper text-ink font-serif selection:bg-accent-subtle flex overflow-hidden">
      {/* Sidebar — masthead + back-issues */}
      <aside
        className={[
          'border-r border-rule-faint bg-paper-subtle hidden md:flex flex-col z-20 flex-shrink-0 transition-[width] duration-base ease-standard',
          sidebarCollapsed ? 'w-14' : 'w-60',
        ].join(' ')}
      >
        <div className={['border-b border-rule-faint flex items-center', sidebarCollapsed ? 'justify-center p-3' : 'justify-between p-5'].join(' ')}>
          {!sidebarCollapsed && (
            <button onClick={handleBack} className="text-left block flex-1 min-w-0">
              <span className="font-display italic text-2xl text-ink leading-none">Thesis</span>
              <p className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mt-2">
                Investment Research
              </p>
            </button>
          )}
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-sm text-ink-tertiary hover:text-ink hover:bg-paper-raised transition-colors duration-fast"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} /> : <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />}
          </button>
        </div>

        <div className={['flex-1 flex flex-col min-h-0', sidebarCollapsed ? 'p-2' : 'p-4'].join(' ')}>
          {!sidebarCollapsed && (
            <h3 className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary mb-3 px-1">
              History
            </h3>
          )}
          <div className="flex-1 overflow-y-auto space-y-1">
            {historyLoading ? (
              !sidebarCollapsed && (
                <div className="flex items-center py-4 px-1">
                  <span className="font-serif italic text-caption text-ink-tertiary animate-pulse">Loading…</span>
                </div>
              )
            ) : history.length === 0 ? (
              !sidebarCollapsed && (
                <p className="font-serif italic text-caption text-ink-tertiary px-1">No past reports.</p>
              )
            ) : (
              history.map((item) => {
                const active = sessionId === item.id;
                const statusClass =
                  item.status === 'completed' ? 'bg-bull-subtle text-bull-emphasis' :
                  item.status === 'failed' ? 'bg-bear-subtle text-bear-emphasis' :
                  'bg-warn-subtle text-warn-emphasis';
                if (sidebarCollapsed) {
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSessionId(item.id)}
                      title={`${item.ticker} · ${item.status}`}
                      className={[
                        'w-full px-1 py-2 rounded-sm transition-colors duration-fast flex items-center justify-center',
                        active ? 'bg-accent-subtle' : 'hover:bg-paper-raised',
                      ].join(' ')}
                    >
                      <span className={[
                        'font-mono text-caption tabular-nums',
                        active ? 'text-accent-emphasis font-semibold' : 'text-ink',
                      ].join(' ')}>
                        {item.ticker}
                      </span>
                    </button>
                  );
                }
                return (
                  <button
                    key={item.id}
                    onClick={() => setSessionId(item.id)}
                    className={[
                      'w-full text-left px-3 py-2.5 rounded-sm transition-colors duration-fast border-l-2',
                      active
                        ? 'bg-accent-subtle border-accent-emphasis'
                        : 'border-transparent hover:bg-paper-raised',
                    ].join(' ')}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-mono text-body-sm text-ink tabular-nums">{item.ticker}</span>
                      <span className={`font-sans text-micro tracking-wide uppercase px-1.5 py-0.5 rounded-sm ${statusClass}`}>
                        {item.status}
                      </span>
                    </div>
                    <div className="font-serif italic text-caption text-ink-tertiary mt-1">
                      {formatRelativeTime(item.created_at)}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      <main className="relative z-10 flex-1 overflow-y-auto h-screen">
        <div className="w-full px-6 lg:px-10 py-6 flex flex-col min-h-full">
          {/* Editorial masthead — page furniture: dateline, issue, folio */}
          <header className="flex items-baseline justify-between pb-3 border-b border-rule-strong">
            <div className="flex items-baseline gap-3">
              <span className="font-display italic text-xl text-ink leading-none">Thesis</span>
              <span className="hidden sm:inline font-sans text-micro tracking-[0.2em] uppercase text-ink-tertiary">
                Intelligence
              </span>
            </div>
            <div className="hidden md:flex items-baseline gap-5 font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">
              <span className="font-serif italic normal-case tracking-normal text-caption text-ink-secondary">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </span>
              <span className="text-rule">|</span>
              <span>Vol. I · No. {String((new Date().getDate() * 7) % 99 + 12).padStart(3, '0')}</span>
              <span className="text-rule">|</span>
              <span className="font-mono tabular-nums tracking-normal">{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} ET</span>
            </div>
          </header>

          {/* Subtle thin double-rule (NYT-style) */}
          <div className="border-t border-rule-faint mt-1 mb-6" />

          <div className="flex-1">
            {!sessionId ? (
              <div className="flex flex-col items-center justify-center min-h-[70vh]">
                <Search onSearch={handleSearch} loading={loading} />
              </div>
            ) : (
              <Dashboard sessionId={sessionId} onBack={handleBack} />
            )}
          </div>

          {/* Colophon footer — folio + tagline */}
          <footer className="border-t border-rule-faint mt-10 pt-4 pb-2 flex flex-wrap items-baseline justify-between gap-3">
            <span className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">
              Thesis Research · Multi-Agent Pipeline · A Quiet Newspaper for Loud Markets
            </span>
            <span className="font-mono text-caption text-ink-tertiary tabular-nums">
              — {String(new Date().getFullYear())} · Page 01 —
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;
