import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtCompactINR, fmtINR } from "../lib/utils";

const PURPLE = "#7040E8";
const PURPLE_MUTED = "#E3DAFB";
const GRID = "#EEECF6";
const TICK = { fontSize: 12, fill: "#706E94" };

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const value = payload[0].value;
  if (value === null || value === undefined) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-label">{row.tooltipLabel || row.name}</p>
      <p className="chart-tooltip-value">{fmtINR(value)}</p>
    </div>
  );
}

const yAxis = <YAxis tick={TICK} tickLine={false} axisLine={false} width={52} tickCount={5} tickFormatter={fmtCompactINR} />;

// Value bubble drawn above the highlighted bar.
function bubble(highlightIndex) {
  return function Bubble({ x, y, width, value, index }) {
    if (index !== highlightIndex || !value) return null;
    const text = fmtCompactINR(value);
    const w = text.length * 8 + 18;
    const cx = x + width / 2;
    return (
      <g>
        <rect x={cx - w / 2} y={y - 32} width={w} height={24} rx={12} fill={PURPLE} />
        <polygon points={`${cx - 5},${y - 9} ${cx + 5},${y - 9} ${cx},${y - 3}`} fill={PURPLE} />
        <text x={cx} y={y - 16} textAnchor="middle" fontSize={12} fontWeight={600} fill="#fff">
          {text}
        </text>
      </g>
    );
  };
}

// Bars for months, weekdays or days. The highlighted bar is purple with a value bubble.
export function SpendBars({ data, highlightKey, height = 240, showAxis = true }) {
  const highlightIndex = data.findIndex((d) => d.key === highlightKey);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 38, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval={data.length <= 8 ? 0 : "preserveStartEnd"} minTickGap={12} />
        {showAxis && yAxis}
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(112, 64, 232, 0.06)" }} />
        <Bar dataKey="total" name="Spent" isAnimationActive={false} radius={[8, 8, 8, 8]} maxBarSize={34}>
          {data.map((d) => (
            <Cell key={d.key} fill={d.key === highlightKey ? PURPLE : PURPLE_MUTED} />
          ))}
          <LabelList dataKey="total" content={bubble(highlightIndex)} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WeekdayBars({ data, height = 240 }) {
  const max = Math.max(...data.map((d) => d.total));
  const peak = max > 0 ? data.find((d) => d.total === max).label : null;
  return <SpendBars data={data.map((d) => ({ ...d, key: d.label }))} highlightKey={peak} height={height} />;
}

export function DailyArea({ data, height = 240 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="dailyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={PURPLE} stopOpacity={0.22} />
            <stop offset="100%" stopColor={PURPLE} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={32} />
        {yAxis}
        <Tooltip content={<ChartTooltip />} />
        <Area isAnimationActive={false} type="monotone" dataKey="total" name="Spent" stroke={PURPLE} strokeWidth={2.5} fill="url(#dailyFill)" activeDot={{ r: 5, fill: "#FF6B35", stroke: "#fff", strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// Percentage bubble on each ring segment.
function SegmentLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent, fill }) {
  if (percent < 0.06 || percent > 0.99) return null;
  const rad = Math.PI / 180;
  const r = (innerRadius + outerRadius) / 2;
  const x = cx + r * Math.cos(-midAngle * rad);
  const y = cy + r * Math.sin(-midAngle * rad);
  return (
    <g>
      <circle cx={x} cy={y} r={16} fill="#fff" />
      <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700} fill={fill}>
        {Math.round(percent * 100)}%
      </text>
    </g>
  );
}

export function CategoryDonut({ data, total, height = 240 }) {
  const rows = data.map((d) => ({ ...d, tooltipLabel: d.name }));
  return (
    <div className="donut">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={rows}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="52%"
            outerRadius="96%"
            paddingAngle={rows.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
            labelLine={false}
            label={SegmentLabel}
          >
            {rows.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-center" aria-hidden="true">
        <span className="donut-label">Total</span>
        <span className="donut-value">{fmtINR(total)}</span>
      </div>
    </div>
  );
}

export function CategoryLegend({ data }) {
  return (
    <ul className="legend">
      {data.map((d) => (
        <li key={d.name} className="legend-row">
          <span className="dot" style={{ background: d.color }} aria-hidden="true" />
          <span className="legend-name">{d.name}</span>
          <span className="legend-share">{d.share.toFixed(0)}%</span>
          <span className="legend-value num">{fmtINR(d.value)}</span>
        </li>
      ))}
    </ul>
  );
}
