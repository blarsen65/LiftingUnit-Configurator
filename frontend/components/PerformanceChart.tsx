import React from 'react';
import type { PerformanceCurveData } from '../types';

interface PerformanceChartProps {
    data: PerformanceCurveData;
    designPoint: {
        flowRate: number;
        head: number;
    };
}

const AXIS_COLOR = "currentColor";
const GRID_COLOR = "#e5e7eb";
const DARK_GRID_COLOR = "#374151";
const HEAD_COLOR = "#3b82f6";
const POWER_COLOR = "#10b981";
const DUTY_POINT_COLOR = "#ef4444";

export const PerformanceChart: React.FC<PerformanceChartProps> = ({ data, designPoint }) => {
    const { points, notes } = data;

    // SVG dimensions and padding
    const width = 500;
    const height = 300;
    const padding = { top: 20, right: 60, bottom: 50, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Find data ranges, add 10% buffer
    const maxFlow = Math.max(...points.map(p => p.flowRate)) * 1.1;
    const maxHead = Math.max(...points.map(p => p.head)) * 1.1;
    const maxPower = Math.max(...points.map(p => p.power)) * 1.1;

    // Create scaling functions
    const xScale = (flow: number) => padding.left + (flow / maxFlow) * chartWidth;
    const yHeadScale = (head: number) => padding.top + chartHeight - (head / maxHead) * chartHeight;
    const yPowerScale = (power: number) => padding.top + chartHeight - (power / maxPower) * chartHeight;

    // Create path strings for the lines
    const headPath = points.map(p => `${xScale(p.flowRate)},${yHeadScale(p.head)}`).join(' L');
    const powerPath = points.map(p => `${xScale(p.flowRate)},${yPowerScale(p.power)}`).join(' L');

    // Ticks for axes
    const xTicks = Array.from({ length: 5 }, (_, i) => (maxFlow / 4) * i);
    const yHeadTicks = Array.from({ length: 5 }, (_, i) => (maxHead / 4) * i);
    const yPowerTicks = Array.from({ length: 5 }, (_, i) => (maxPower / 4) * i);

    return (
        <div className="text-gray-600 dark:text-gray-400">
            <svg id="performance-curve-chart" viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" aria-labelledby="chart-title">
                <title id="chart-title">Pump Performance Curves</title>
                {/* Dark mode grid lines */}
                <g className="dark:opacity-100 opacity-0">
                    {xTicks.map(tick => <line key={`gx-${tick}`} x1={xScale(tick)} y1={padding.top} x2={xScale(tick)} y2={padding.top + chartHeight} stroke={DARK_GRID_COLOR} strokeWidth="1" />)}
                    {yHeadTicks.map(tick => <line key={`gy-${tick}`} y1={yHeadScale(tick)} x1={padding.left} y2={yHeadScale(tick)} x2={padding.left + chartWidth} stroke={DARK_GRID_COLOR} strokeWidth="1" />)}
                </g>
                 {/* Light mode grid lines */}
                <g className="dark:opacity-0 opacity-100">
                     {xTicks.map(tick => <line key={`gx-${tick}`} x1={xScale(tick)} y1={padding.top} x2={xScale(tick)} y2={padding.top + chartHeight} stroke={GRID_COLOR} strokeWidth="1" />)}
                    {yHeadTicks.map(tick => <line key={`gy-${tick}`} y1={yHeadScale(tick)} x1={padding.left} y2={yHeadScale(tick)} x2={padding.left + chartWidth} stroke={GRID_COLOR} strokeWidth="1" />)}
                </g>
                
                {/* Axes */}
                <line x1={padding.left} y1={padding.top + chartHeight} x2={width - padding.right} y2={padding.top + chartHeight} stroke={AXIS_COLOR} strokeWidth="1" />
                <line x1={padding.left} y1={padding.top} x2={padding.left} y2={padding.top + chartHeight} stroke={AXIS_COLOR} strokeWidth="1" />
                <line x1={width - padding.right} y1={padding.top} x2={width - padding.right} y2={padding.top + chartHeight} stroke={AXIS_COLOR} strokeWidth="1" />

                {/* Axis Labels and Ticks */}
                {/* X-Axis */}
                <text x={padding.left + chartWidth / 2} y={height - 5} textAnchor="middle" fontSize="12" fill={AXIS_COLOR} fontWeight="bold">Flow Rate (m³/h)</text>
                {xTicks.map(tick => (
                    <text key={`xtick-${tick}`} x={xScale(tick)} y={padding.top + chartHeight + 20} textAnchor="middle" fontSize="10" fill={AXIS_COLOR}>{Math.round(tick)}</text>
                ))}

                {/* Y-Axis Head */}
                <text transform={`rotate(-90 ${padding.left - 40} ${padding.top + chartHeight/2})`} x={padding.left - 40} y={padding.top + chartHeight/2} textAnchor="middle" fontSize="12" fill={HEAD_COLOR} fontWeight="bold">Head (m)</text>
                {yHeadTicks.map(tick => (
                     <text key={`ytick-head-${tick}`} x={padding.left - 8} y={yHeadScale(tick) + 3} textAnchor="end" fontSize="10" fill={HEAD_COLOR}>{Math.round(tick)}</text>
                ))}

                {/* Y-Axis Power */}
                 <text transform={`rotate(90 ${width - padding.right + 40} ${padding.top + chartHeight/2})`} x={width - padding.right + 40} y={padding.top + chartHeight/2} textAnchor="middle" fontSize="12" fill={POWER_COLOR} fontWeight="bold">Power (kW)</text>
                {yPowerTicks.map(tick => (
                     <text key={`ytick-power-${tick}`} x={width - padding.right + 8} y={yPowerScale(tick) + 3} textAnchor="start" fontSize="10" fill={POWER_COLOR}>{tick.toFixed(1)}</text>
                ))}

                {/* Data Lines */}
                <path d={`M${headPath}`} fill="none" stroke={HEAD_COLOR} strokeWidth="2.5" />
                <path d={`M${powerPath}`} fill="none" stroke={POWER_COLOR} strokeWidth="2.5" />
                
                {/* Duty Point */}
                <circle cx={xScale(designPoint.flowRate)} cy={yHeadScale(designPoint.head)} r="5" fill={DUTY_POINT_COLOR} stroke="white" strokeWidth="2" />
                <text x={xScale(designPoint.flowRate)} y={yHeadScale(designPoint.head) - 10} textAnchor="middle" fontSize="10" fill={DUTY_POINT_COLOR} fontWeight="bold">Duty Point</text>
            </svg>
             <div className="mt-4 p-3 text-sm bg-blue-50 dark:bg-blue-900/30 rounded-lg text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
                <span className="font-semibold">AI Insight:</span> {notes}
            </div>
        </div>
    );
};