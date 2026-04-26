import React from 'react';
import clsx from 'clsx';

interface ValuationVerdictData {
    verdict: 'PRICED_FOR_PERFECTION' | 'REASONABLE' | 'CHEAP' | 'EXTREMELY_CHEAP';
    reasoning: string;
    margin_of_safety_pct: number;
    implied_vs_historical_growth: string;
}

interface ValuationVerdictBadgeProps {
    data: ValuationVerdictData;
    size?: 'sm' | 'md' | 'lg';
}

const verdictConfig = {
    PRICED_FOR_PERFECTION: {
        label: 'Priced for Perfection',
        bg: 'bg-bear-subtle',
        border: 'border-bear-emphasis',
        text: 'text-bear-emphasis',
        glow: 'shadow-elev-1',
    },
    REASONABLE: {
        label: 'Reasonable',
        bg: 'bg-warn-subtle',
        border: 'border-warn-subtle',
        text: 'text-warn-emphasis',
        glow: '',
    },
    CHEAP: {
        label: 'Cheap',
        bg: 'bg-bull-subtle',
        border: 'border-bull-emphasis',
        text: 'text-bull-emphasis',
        glow: 'shadow-elev-1',
    },
    EXTREMELY_CHEAP: {
        label: 'Extremely Cheap',
        bg: 'bg-bull-subtle',
        border: 'border-bull-emphasis',
        text: 'text-bull-emphasis',
        glow: 'shadow-elev-2',
    },
};

const ValuationVerdictBadge: React.FC<ValuationVerdictBadgeProps> = ({
    data,
    size = 'md',
}) => {
    const config = verdictConfig[data.verdict] || verdictConfig.REASONABLE;
    const marginSign = data.margin_of_safety_pct >= 0 ? '+' : '';

    const sizeClasses = {
        sm: 'px-2 py-0.5 text-[10px]',
        md: 'px-3 py-1 text-xs',
        lg: 'px-4 py-2 text-sm',
    };

    return (
        <div className="space-y-1">
            <div
                className={clsx(
                    'inline-flex items-center gap-2 rounded-full font-bold border',
                    config.bg,
                    config.border,
                    config.text,
                    config.glow,
                    sizeClasses[size]
                )}
                title={data.reasoning}
            >
                <span>{config.label}</span>
                <span className="opacity-60">|</span>
                <span className="font-mono">
                    {marginSign}
                    {data.margin_of_safety_pct.toFixed(1)}% MoS
                </span>
            </div>
            {size !== 'sm' && (
                <div className="text-[10px] text-ink-tertiary font-medium">
                    {data.implied_vs_historical_growth}
                </div>
            )}
        </div>
    );
};

export default ValuationVerdictBadge;
