import React from 'react';
import { AlertCircle, ShieldAlert } from 'lucide-react';

interface VetoReason {
    metric: string;
    value: number;
    threshold: number;
    interpretation: string;
}

interface VetoBannerProps {
    ticker: string;
    vetoReasons: VetoReason[];
}

const METRIC_LABELS: Record<string, string> = {
    beneish_m_score: 'Beneish M-Score',
    altman_z_score: 'Altman Z-Score',
};

const METRIC_EXPLANATIONS: Record<string, string> = {
    beneish_m_score:
        'The Beneish M-Score detects earnings manipulation. Scores above -1.78 suggest the company may be manipulating its financial statements.',
    altman_z_score:
        'The Altman Z-Score predicts bankruptcy risk. Scores below 1.8 indicate the company is in financial distress.',
};

const VetoBanner: React.FC<VetoBannerProps> = ({ ticker, vetoReasons }) => {
    return (
        <div className="w-full max-w-4xl mx-auto mt-8">
            {/* Main Alert Banner */}
            <div className="bg-bear-subtle border-2 border-bear-emphasis rounded-xl p-6 shadow-elev-2">
                <div className="flex items-start gap-4">
                    <div className="p-3 bg-bear-subtle rounded-xl">
                        <ShieldAlert className="w-8 h-8 text-bear-emphasis" />
                    </div>
                    <div className="flex-1">
                        <h2 className="text-2xl font-bold text-bear-emphasis mb-1">
                            Analysis Vetoed
                        </h2>
                        <p className="text-bear-emphasis/70 text-sm mb-4">
                            The governance gate has halted the analysis of{' '}
                            <span className="font-bold text-bear-emphasis">{ticker}</span> due
                            to critical risk signals. No investment recommendation has
                            been generated.
                        </p>

                        {/* Veto Reasons */}
                        <div className="space-y-3">
                            {vetoReasons.map((reason, i) => (
                                <div
                                    key={i}
                                    className="bg-bear-subtle border border-bear-subtle rounded-lg p-4"
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                            <AlertCircle className="w-4 h-4 text-bear-emphasis" />
                                            <span className="text-sm font-bold text-bear-emphasis uppercase tracking-wider">
                                                {METRIC_LABELS[reason.metric] || reason.metric}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3 text-sm font-mono">
                                            <span className="text-bear-emphasis font-bold">
                                                {reason.value}
                                            </span>
                                            <span className="text-bear-emphasis/50">|</span>
                                            <span className="text-bear-emphasis/50">
                                                threshold: {reason.threshold}
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-sm text-bear-emphasis/60">
                                        {reason.interpretation}
                                    </p>
                                    {METRIC_EXPLANATIONS[reason.metric] && (
                                        <p className="text-xs text-bear-emphasis/40 mt-2 border-t border-bear-subtle pt-2">
                                            {METRIC_EXPLANATIONS[reason.metric]}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default VetoBanner;
