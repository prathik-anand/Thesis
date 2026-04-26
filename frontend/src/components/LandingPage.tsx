import React from 'react';
import {
  Shield,
  Search,
  Lock,
  Zap,
  BarChart3,
  Globe,
  Users,
  TrendingUp,
  AlertTriangle,
  Briefcase,
} from 'lucide-react';

interface LandingPageProps {
  onLaunch: () => void;
}

const agents: Array<{
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  active?: boolean;
}> = [
  { label: 'Technical Agent', Icon: Zap },
  { label: 'Fundamental Agent', Icon: BarChart3 },
  { label: 'Sector Agent', Icon: Globe },
  { label: 'Management Agent', Icon: Users },
  { label: 'Quant Agent', Icon: TrendingUp, active: true },
  { label: 'Risk Agent', Icon: AlertTriangle },
  { label: 'Portfolio Manager', Icon: Briefcase },
];

const features = [
  {
    Icon: Shield,
    kicker: 'I',
    title: 'Institutional Grade',
    body: 'Specialized AI analysts working around the clock to debate every trade.',
  },
  {
    Icon: Search,
    kicker: 'II',
    title: 'Deep Research',
    body: 'Analyzing thousands of pages of financial documents in seconds.',
  },
  {
    Icon: Lock,
    kicker: 'III',
    title: 'Unbiased & Clear',
    body: 'Synthesizing high-conviction investment signals from conflicting data.',
  },
];

const LandingPage: React.FC<LandingPageProps> = ({ onLaunch }) => {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl px-6 md:px-12 py-10 md:py-14 flex flex-col gap-14">
        {/* Masthead */}
        <header className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-display italic text-2xl text-ink">Thesis</span>
            <span className="font-sans text-micro tracking-[0.2em] uppercase text-ink-tertiary">
              Intelligence
            </span>
          </div>
          <span className="font-sans text-micro tracking-[0.18em] uppercase text-ink-tertiary">
            Est. 2026 · Vol. I
          </span>
        </header>

        <div className="border-t border-rule-strong" />

        {/* Hero + Committee */}
        <main className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-20 items-start">
          <div className="space-y-8 max-w-prose">
            <div className="font-sans text-micro tracking-[0.22em] uppercase text-accent-emphasis">
              + The Brief — Equity Research Briefing
            </div>

            <h1 className="font-display text-display text-ink">
              <span className="italic">The hedge fund</span>
              <br />
              in your pocket.
            </h1>

            <p className="font-serif text-body-lg text-ink-secondary leading-relaxed">
              91% of retail traders lose money because they are outgunned.{' '}
              <em className="text-ink not-italic font-semibold">Thesis</em> gives you an{' '}
              <em className="text-ink">autonomous AI investment committee</em> — six specialized
              agents who debate every trade and deliver an institutional-grade thesis, verdict, and
              confidence score in minutes.
            </p>

            <div className="flex items-center gap-6 pt-2">
              <button
                onClick={onLaunch}
                className="font-sans text-chrome font-medium px-8 h-12 bg-ink text-ink-inverse rounded-md hover:bg-ink-secondary transition-colors duration-base ease-standard"
              >
                Launch App →
              </button>
              <span className="font-serif italic text-caption text-ink-tertiary">
                no login required
              </span>
            </div>
          </div>

          {/* Committee — editorial reference card */}
          <aside className="bg-paper-raised border border-rule rounded-md shadow-elev-2 overflow-hidden">
            <div className="px-6 py-4 border-b border-rule flex items-baseline justify-between">
              <span className="font-sans text-micro tracking-[0.2em] uppercase text-ink-tertiary">
                AI Investment Committee
              </span>
              <span className="font-mono text-caption text-ink-tertiary tabular-nums">
                07 agents
              </span>
            </div>
            <ul>
              {agents.map(({ label, Icon, active }, i) => (
                <li
                  key={label}
                  className={[
                    'flex items-center justify-between px-6 py-3 border-b border-rule-faint last:border-0 transition-colors duration-fast',
                    active ? 'bg-accent-subtle' : 'hover:bg-paper-subtle',
                  ].join(' ')}
                >
                  <span className="flex items-center gap-4">
                    <span className="font-mono text-caption text-ink-tertiary tabular-nums">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={[
                        'font-serif text-body',
                        active ? 'text-accent-emphasis font-semibold' : 'text-ink',
                      ].join(' ')}
                    >
                      {label}
                    </span>
                  </span>
                  <Icon
                    className={active ? 'w-4 h-4 text-accent-emphasis' : 'w-4 h-4 text-ink-tertiary'}
                    strokeWidth={1.75}
                  />
                </li>
              ))}
            </ul>
          </aside>
        </main>

        <div className="border-t border-rule-strong" />

        {/* Feature row — three pillars */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {features.map(({ Icon, kicker, title, body }) => (
            <article
              key={title}
              className="bg-paper-raised border border-rule rounded-md p-8 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5 text-accent-emphasis" strokeWidth={1.5} />
                <span className="font-mono text-caption text-ink-tertiary tabular-nums">{kicker}</span>
              </div>
              <h4 className="font-display italic text-lead text-ink">{title}</h4>
              <p className="font-serif text-body-sm text-ink-secondary leading-relaxed">{body}</p>
            </article>
          ))}
        </section>

        {/* Colophon */}
        <footer className="border-t border-rule-faint pt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="font-sans text-caption tracking-[0.1em] uppercase text-ink-tertiary">
            Thesis Research · Multi-Agent Pipeline
          </span>
          <span className="font-mono text-caption text-ink-tertiary tabular-nums">v0.1 · 2026</span>
        </footer>
      </div>
    </div>
  );
};

export default LandingPage;
