// Charts.jsx - small SVG/HTML charts for the admin dashboard (no chart library)
// Author: Reachnid Group
// Centennial College - Fall 2026

// LineChart    - values over time, one or more series, crosshair + tooltip on hover/arrow keys
// ColumnChart  - one value per day as columns, tooltip per column
// BarList      - ranked horizontal bars with the value at the tip
// SegmentBar   - parts of a whole as one segmented bar, with a legend
// Colours come from CSS variables on .dash (see dashboard.css), so dark mode just works.

//=============================================================
//                          IMPORTS
//=============================================================

import { useEffect, useRef, useState } from 'react';

//=============================================================
//                          HELPERS
//=============================================================

// 2417 -> "2,417"
export const formatNum = (n) => (typeof n === 'number' ? n.toLocaleString('en-CA') : n);

// axis ticks: full numbers under 10,000, then 10K, 20K…
const tickLabel = (n) => (n >= 10000 ? `${Math.round(n / 1000)}K` : formatNum(n));

// "2026-12-04" -> "Dec 4"  /  "Fri, Dec 4"
const shortDay = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
const longDay = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-CA', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

// whole-number axis ticks from 0 up to a round number >= max
function niceTicks(max, count = 4) {
  const rough = Math.max(max, count) / count;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough),
  );
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return ticks;
}

// a column with a 4px rounded top and a square base
function columnPath(x, y, w, h) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

// track an element's width so the SVG can be drawn at real pixel size (crisp text)
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

//=============================================================
//                          TOOLTIP
//=============================================================

// floats beside the hovered point; flips to the left near the right edge
const Tooltip = ({ x, y, width, title, rows }) => {
  const flip = x > width - 180;
  return (
    <div
      className="chart-tooltip"
      style={{
        left: x,
        top: y,
        transform: `translate(${flip ? 'calc(-100% - 12px)' : '12px'}, 0)`,
      }}
      role="status"
    >
      <strong>{title}</strong>
      {rows.map((r) => (
        <span key={r.label} className="chart-tooltip-row">
          {r.color && <i style={{ background: r.color }} aria-hidden="true" />}
          {r.label}
          <b>{formatNum(r.value)}</b>
        </span>
      ))}
    </div>
  );
};

//=============================================================
//                         LINE CHART
//=============================================================

// data = [{ day, ...values }], series = [{ key, label, color, area? }]
export const LineChart = ({ data, series, height = 260, label }) => {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);

  const m = { top: 14, right: 48, bottom: 28, left: 44 };
  const w = Math.max(1, width - m.left - m.right);
  const h = height - m.top - m.bottom;
  const last = data.length - 1;
  const ticks = niceTicks(Math.max(0, ...data.flatMap((d) => series.map((s) => d[s.key]))));
  const top = ticks[ticks.length - 1];
  const x = (i) => m.left + (last > 0 ? (i * w) / last : w / 2);
  const y = (v) => m.top + h - (v / top) * h;
  const line = (key) =>
    data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join('');
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(w / 64))));

  // end labels: one per series at the last point, pushed apart so they never overlap
  const ends = series
    .map((s) => ({ ...s, value: data[last]?.[s.key] ?? 0 }))
    .map((s) => ({ ...s, ly: y(s.value) }))
    .sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < ends.length; i += 1) ends[i].ly = Math.max(ends[i].ly, ends[i - 1].ly + 14);

  function pointAt(clientX, svg) {
    const px = clientX - svg.getBoundingClientRect().left;
    return Math.min(last, Math.max(0, Math.round(((px - m.left) / w) * last)));
  }
  function onKey(e) {
    if (e.key === 'ArrowLeft') setHover((i) => Math.max(0, (i ?? last) - 1));
    else if (e.key === 'ArrowRight') setHover((i) => Math.min(last, (i ?? -1) + 1));
    else return;
    e.preventDefault();
  }

  return (
    <div className="chart" ref={ref} style={{ height }}>
      {width > 0 && data.length > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          tabIndex={0}
          onMouseMove={(e) => setHover(pointAt(e.clientX, e.currentTarget))}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(last)}
          onBlur={() => setHover(null)}
          onKeyDown={onKey}
        >
          {/* grid + y ticks */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                className={t ? 'chart-grid' : 'chart-axis'}
                x1={m.left}
                x2={m.left + w}
                y1={y(t)}
                y2={y(t)}
              />
              <text className="chart-tick" x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {tickLabel(t)}
              </text>
            </g>
          ))}

          {/* x labels */}
          {data.map(
            (d, i) =>
              (last - i) % labelEvery === 0 && (
                <text
                  key={d.day}
                  className="chart-tick"
                  x={x(i)}
                  y={height - 8}
                  textAnchor="middle"
                >
                  {shortDay(d.day)}
                </text>
              ),
          )}

          {/* area washes, then lines */}
          {series
            .filter((s) => s.area)
            .map((s) => (
              <path
                key={`${s.key}-area`}
                d={`${line(s.key)}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`}
                style={{ fill: s.color, opacity: 0.1 }}
              />
            ))}
          {series.map((s) => (
            <path key={s.key} d={line(s.key)} className="chart-line" style={{ stroke: s.color }} />
          ))}

          {/* crosshair */}
          {hover !== null && (
            <line
              className="chart-crosshair"
              x1={x(hover)}
              x2={x(hover)}
              y1={m.top}
              y2={m.top + h}
            />
          )}

          {/* end dots (or hover dots) with a surface ring */}
          {series.map((s) => {
            const i = hover ?? last;
            return (
              <circle
                key={`${s.key}-dot`}
                cx={x(i)}
                cy={y(data[i][s.key])}
                r="4"
                className="chart-dot"
                style={{ fill: s.color }}
              />
            );
          })}

          {/* direct labels at the line ends */}
          {hover === null &&
            ends.map((s) => (
              <text key={`${s.key}-end`} className="chart-end" x={x(last) + 9} y={s.ly} dy="0.32em">
                {formatNum(s.value)}
              </text>
            ))}
        </svg>
      )}

      {hover !== null && (
        <Tooltip
          x={x(hover)}
          y={m.top}
          width={width}
          title={longDay(data[hover].day)}
          rows={series.map((s) => ({ label: s.label, value: data[hover][s.key], color: s.color }))}
        />
      )}
    </div>
  );
};

//=============================================================
//                        COLUMN CHART
//=============================================================

// data = [{ day, [valueKey] }] - one column per day, the tallest one labelled
export const ColumnChart = ({ data, valueKey, name, color, height = 180, label }) => {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);

  const m = { top: 20, right: 8, bottom: 26, left: 34 };
  const w = Math.max(1, width - m.left - m.right);
  const h = height - m.top - m.bottom;
  const values = data.map((d) => d[valueKey]);
  const ticks = niceTicks(Math.max(0, ...values), 3);
  const top = ticks[ticks.length - 1];
  const slot = w / Math.max(1, data.length);
  const barW = Math.max(2, Math.min(24, slot - 2));
  const y = (v) => m.top + h - (v / top) * h;
  const peak = values.indexOf(Math.max(...values));
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(w / 56))));

  return (
    <div className="chart" ref={ref} style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                className={t ? 'chart-grid' : 'chart-axis'}
                x1={m.left}
                x2={m.left + w}
                y1={y(t)}
                y2={y(t)}
              />
              <text className="chart-tick" x={m.left - 7} y={y(t)} dy="0.32em" textAnchor="end">
                {tickLabel(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const bx = m.left + i * slot + (slot - barW) / 2;
            const v = d[valueKey];
            return (
              <g key={d.day}>
                <path
                  d={columnPath(bx, y(v), barW, y(0) - y(v))}
                  style={{ fill: color, opacity: hover === null || hover === i ? 1 : 0.45 }}
                />
                {(data.length - 1 - i) % labelEvery === 0 && (
                  <text className="chart-tick" x={bx + barW / 2} y={height - 8} textAnchor="middle">
                    {shortDay(d.day)}
                  </text>
                )}
                {/* label the tallest column only */}
                {i === peak && v > 0 && (
                  <text className="chart-end" x={bx + barW / 2} y={y(v) - 6} textAnchor="middle">
                    {formatNum(v)}
                  </text>
                )}
                {/* hit target: the whole slot, taller than the mark */}
                <rect
                  x={m.left + i * slot}
                  y={m.top}
                  width={slot}
                  height={h}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            );
          })}
        </svg>
      )}

      {hover !== null && (
        <Tooltip
          x={m.left + (hover + 0.5) * slot}
          y={m.top}
          width={width}
          title={longDay(data[hover].day)}
          rows={[{ label: name, value: data[hover][valueKey], color }]}
        />
      )}
    </div>
  );
};

//=============================================================
//                          BAR LIST
//=============================================================

// rows = [{ label, value }] - largest first, value at each bar's tip
export const BarList = ({ rows, color, empty = 'No data yet', unit = '' }) => {
  const [hover, setHover] = useState(null);
  if (!rows.length) return <p className="chart-empty">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((t, r) => t + r.value, 0);

  return (
    <ul className="barlist">
      {rows.map((r, i) => (
        <li
          key={r.label}
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover(null)}
          className={hover === i ? 'is-hover' : undefined}
          title={`${r.label}: ${formatNum(r.value)}${unit} (${Math.round((r.value / (total || 1)) * 100)}% of total)`}
        >
          <span className="barlist-label">{r.label}</span>
          <span className="barlist-track">
            <span
              className="barlist-bar"
              style={{ width: `${(r.value / max) * 82}%`, background: color }}
            />
            <span className="barlist-value">{formatNum(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
};

//=============================================================
//                         SEGMENT BAR
//=============================================================

// parts = [{ label, value, color }] - one bar split into parts, legend underneath
export const SegmentBar = ({ parts, label }) => {
  const [hover, setHover] = useState(null);
  const total = parts.reduce((t, p) => t + p.value, 0);
  const pct = (v) => `${total ? Math.round((v / total) * 100) : 0}%`;

  return (
    <div className="segbar-wrap">
      <div
        className="segbar"
        role="img"
        aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(', ')}`}
      >
        {total === 0 ? (
          <span className="segbar-empty" />
        ) : (
          parts
            .filter((p) => p.value > 0)
            .map((p) => (
              <span
                key={p.label}
                style={{
                  flexGrow: p.value,
                  background: p.color,
                  opacity: hover && hover !== p.label ? 0.45 : 1,
                }}
                onMouseEnter={() => setHover(p.label)}
                onMouseLeave={() => setHover(null)}
                title={`${p.label}: ${formatNum(p.value)} (${pct(p.value)})`}
              />
            ))
        )}
      </div>
      <ul className="seg-legend">
        {parts.map((p) => (
          <li
            key={p.label}
            onMouseEnter={() => setHover(p.label)}
            onMouseLeave={() => setHover(null)}
            className={hover === p.label ? 'is-hover' : undefined}
          >
            <i style={{ background: p.color }} aria-hidden="true" />
            {p.label}
            <strong>{formatNum(p.value)}</strong>
            <span>{pct(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
