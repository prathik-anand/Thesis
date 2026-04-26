import React from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
    Cell,
} from 'recharts';

interface MonteCarloData {
    fair_value_p10: number;
    fair_value_p25: number;
    fair_value_p50: number;
    fair_value_p75: number;
    fair_value_p90: number;
    current_price: number;
    margin_of_safety: number;
    percentile_of_current_price: number;
}

interface MonteCarloChartProps {
    data: MonteCarloData;
}

const MonteCarloChart: React.FC<MonteCarloChartProps> = ({ data }) => {
    const {
        fair_value_p10,
        fair_value_p25,
        fair_value_p50,
        fair_value_p75,
        fair_value_p90,
        current_price,
    } = data;

    // Build chart data as stacked ranges
    const chartData = [
        {
            name: 'Fair Value Distribution',
            // Each segment represents the delta between percentiles
            base: fair_value_p10,
            p10_p25: fair_value_p25 - fair_value_p10,
            p25_p50: fair_value_p50 - fair_value_p25,
            p50_p75: fair_value_p75 - fair_value_p50,
            p75_p90: fair_value_p90 - fair_value_p75,
        },
    ];

    const formatCurrency = (value: number) => {
        if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`;
        if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
        if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
        return `$${value.toFixed(2)}`;
    };

    const percentiles = [
        { label: 'P10 (Pessimistic)', value: fair_value_p10, color: 'text-bear-emphasis' },
        { label: 'P25', value: fair_value_p25, color: 'text-warn-emphasis' },
        { label: 'P50 (Median)', value: fair_value_p50, color: 'text-accent-emphasis' },
        { label: 'P75', value: fair_value_p75, color: 'text-bull-emphasis' },
        { label: 'P90 (Optimistic)', value: fair_value_p90, color: 'text-bull-emphasis' },
    ];

    return (
        <div className="space-y-4">
            <div className="h-24 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
                    >
                        <XAxis
                            type="number"
                            domain={[
                                Math.floor(fair_value_p10 * 0.9),
                                Math.ceil(fair_value_p90 * 1.1),
                            ]}
                            tickFormatter={formatCurrency}
                            tick={{ fill: '#64748b', fontSize: 10 }}
                            axisLine={{ stroke: '#334155' }}
                            tickLine={{ stroke: '#334155' }}
                        />
                        <YAxis type="category" dataKey="name" hide />
                        <Tooltip
                            content={({ active }) => {
                                if (!active) return null;
                                return (
                                    <div className="bg-paper-raised border border-rule rounded-lg p-3 text-xs space-y-1 shadow-xl">
                                        {percentiles.map((p) => (
                                            <div
                                                key={p.label}
                                                className="flex justify-between gap-4"
                                            >
                                                <span className="text-ink-secondary">
                                                    {p.label}
                                                </span>
                                                <span className={`font-mono font-bold ${p.color}`}>
                                                    {formatCurrency(p.value)}
                                                </span>
                                            </div>
                                        ))}
                                        <div className="border-t border-rule pt-1 mt-1 flex justify-between gap-4">
                                            <span className="text-ink font-semibold">
                                                Current Price
                                            </span>
                                            <span className="font-mono font-bold text-ink">
                                                {formatCurrency(current_price)}
                                            </span>
                                        </div>
                                    </div>
                                );
                            }}
                        />
                        {/* Invisible base to offset */}
                        <Bar dataKey="base" stackId="a" fill="transparent" />
                        {/* P10 to P25 range */}
                        <Bar dataKey="p10_p25" stackId="a" radius={[4, 0, 0, 4]}>
                            <Cell fill="rgba(244, 63, 94, 0.3)" />
                        </Bar>
                        {/* P25 to P50 range */}
                        <Bar dataKey="p25_p50" stackId="a">
                            <Cell fill="rgba(251, 191, 36, 0.3)" />
                        </Bar>
                        {/* P50 to P75 range */}
                        <Bar dataKey="p50_p75" stackId="a">
                            <Cell fill="rgba(52, 211, 153, 0.3)" />
                        </Bar>
                        {/* P75 to P90 range */}
                        <Bar dataKey="p75_p90" stackId="a" radius={[0, 4, 4, 0]}>
                            <Cell fill="rgba(16, 185, 129, 0.3)" />
                        </Bar>
                        {/* Current price reference line */}
                        <ReferenceLine
                            x={current_price}
                            stroke="#ffffff"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            label={{
                                value: `Current: ${formatCurrency(current_price)}`,
                                position: 'top',
                                fill: '#ffffff',
                                fontSize: 11,
                                fontWeight: 'bold',
                            }}
                        />
                        {/* Median reference line */}
                        <ReferenceLine
                            x={fair_value_p50}
                            stroke="#818cf8"
                            strokeWidth={1.5}
                            strokeDasharray="2 2"
                            label={{
                                value: `Median: ${formatCurrency(fair_value_p50)}`,
                                position: 'bottom',
                                fill: '#818cf8',
                                fontSize: 10,
                            }}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </div>

            {/* Percentile grid */}
            <div className="grid grid-cols-5 gap-2">
                {percentiles.map((p) => (
                    <div
                        key={p.label}
                        className="text-center p-2 bg-paper-raised border border-rule rounded-lg"
                    >
                        <div className="text-[9px] text-ink-tertiary uppercase tracking-wider">
                            {p.label.split(' ')[0]}
                        </div>
                        <div className={`font-mono text-sm font-bold ${p.color}`}>
                            {formatCurrency(p.value)}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default MonteCarloChart;
