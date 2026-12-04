// DatabaseDiagram.jsx - the MongoDB collections drawn as a schema diagram with live counts
// Author: Reachnid Group
// Centennial College - Fall 2026

// Each collection is a card: its name, document count, size and fields. Lines join fields that
// point at another collection (e.g. scores.user -> users). Hover a card to highlight its links.
// `collections` comes from GET /api/admin/dashboard (database.collections).

//=============================================================
//                          IMPORTS
//=============================================================

import { useId, useState } from 'react';
import { formatNum } from './Charts.jsx';

//=============================================================
//                          SETTINGS
//=============================================================

const NODE_W = 236;
const HEAD = 60; // header: name, count line, share bar
const ROW = 22; // one field
const GAP_Y = 30; // between cards in a column
const COL_X = [0, 316, 632];
const WIDTH = COL_X[2] + NODE_W;

// which column each known collection sits in (users in the middle, everything points at it)
const PLACES = { scores: 0, sessions: 0, users: 1, matches: 2, visits: 2, messages: 0 };

//=============================================================
//                          HELPERS
//=============================================================

// 123456 -> "121 KB"
export const formatBytes = (n) => {
  if (typeof n !== 'number') return null;
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return `${n >= 10 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
};

const nodeHeight = (c) => HEAD + Math.max(1, c.fields.length) * ROW + 10;

// place the cards: left and right columns stacked, the middle one centred
function layout(collections) {
  const cols = [[], [], []];
  for (const c of collections) {
    // unknown collections go under users
    cols[PLACES[c.name] ?? 1].push(c);
  }
  const heights = cols.map(
    (col) => col.reduce((t, c) => t + nodeHeight(c), 0) + GAP_Y * Math.max(0, col.length - 1),
  );
  const total = Math.max(...heights);
  const nodes = new Map();
  cols.forEach((col, ci) => {
    let y = ci === 1 ? (total - heights[1]) / 2 : 0;
    for (const c of col) {
      nodes.set(c.name, { ...c, x: COL_X[ci], y, h: nodeHeight(c), col: ci });
      y += nodeHeight(c) + GAP_Y;
    }
  });
  return { nodes, height: total };
}

//=============================================================
//                         COMPONENT
//=============================================================

const DatabaseDiagram = ({ collections }) => {
  const markerId = useId().replace(/:/g, '');
  const [active, setActive] = useState(null);
  const { nodes, height } = layout(collections);
  const maxCount = Math.max(1, ...collections.map((c) => c.count));

  // links: a field with `ref` to a collection that is on the diagram
  const links = [];
  for (const node of nodes.values()) {
    node.fields.forEach((f, i) => {
      const target = f.ref && nodes.get(f.ref);
      if (!target || target === node) return;
      const toRight = target.x > node.x;
      const sx = toRight ? node.x + NODE_W : node.x;
      const sy = node.y + HEAD + i * ROW + ROW / 2;
      const tx = toRight ? target.x : target.x + NODE_W;
      links.push({ from: node.name, to: target.name, sx, sy, tx, field: f.name });
    });
  }
  // spread the arrow heads down the target card's side
  const bySide = new Map();
  for (const l of links) {
    const key = `${l.to}:${l.tx}`;
    bySide.set(key, [...(bySide.get(key) || []), l]);
  }
  for (const group of bySide.values()) {
    group.sort((a, b) => a.sy - b.sy);
    group.forEach((l, i) => {
      l.ty = nodes.get(l.to).y + 24 + i * 14;
    });
  }

  const isLit = (l) => active === null || active === l.from || active === l.to;

  return (
    <div className="db-diagram-scroll">
      <svg
        className="db-diagram"
        viewBox={`-8 -8 ${WIDTH + 16} ${height + 16}`}
        role="img"
        aria-label={`Database diagram: ${collections.map((c) => `${c.name} (${c.count} documents)`).join(', ')}`}
      >
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="8"
            markerHeight="8"
            orient="auto"
          >
            <path d="M0,0L8,4L0,8Z" className="db-arrow" />
          </marker>
        </defs>

        {/* links first, so cards sit on top */}
        {links.map((l) => {
          const dx = (l.tx - l.sx) / 2;
          return (
            <g key={`${l.from}.${l.field}`} className={`db-link${isLit(l) ? '' : ' is-dim'}`}>
              <path
                d={`M${l.sx},${l.sy}C${l.sx + dx},${l.sy} ${l.tx - dx},${l.ty} ${l.tx},${l.ty}`}
                markerEnd={`url(#${markerId})`}
              />
              <circle cx={l.sx} cy={l.sy} r="4" />
            </g>
          );
        })}

        {/* collection cards */}
        {[...nodes.values()].map((n) => {
          const size = formatBytes(n.size);
          return (
            <g
              key={n.name}
              transform={`translate(${n.x},${n.y})`}
              className={`db-node${active && active !== n.name ? ' is-dim' : ''}`}
              onMouseEnter={() => setActive(n.name)}
              onMouseLeave={() => setActive(null)}
            >
              <rect className="db-card" width={NODE_W} height={n.h} rx="12" />
              <path
                className="db-head"
                d={`M0,12Q0,0 12,0H${NODE_W - 12}Q${NODE_W},0 ${NODE_W},12V${HEAD - 6}H0Z`}
              />
              <text className="db-name" x="14" y="22">
                {n.name}
              </text>
              <text className="db-meta" x={NODE_W - 14} y="22" textAnchor="end">
                {formatNum(n.count)} docs
              </text>
              {/* share of all documents */}
              <rect
                className="db-share-track"
                x="14"
                y="34"
                width={NODE_W - 28}
                height="6"
                rx="3"
              />
              <rect
                className="db-share"
                x="14"
                y="34"
                width={Math.max(n.count ? 6 : 0, ((NODE_W - 28) * n.count) / maxCount)}
                height="6"
                rx="3"
              />
              {size && (
                <text className="db-meta" x="14" y={HEAD - 10} fontSize="10">
                  {size} data
                  {n.indexes ? ` · ${n.indexes} index${n.indexes === 1 ? '' : 'es'}` : ''}
                </text>
              )}

              {n.fields.length === 0 && (
                <text className="db-type" x="14" y={HEAD + ROW / 2 + 4}>
                  schema not tracked
                </text>
              )}
              {n.fields.map((f, i) => (
                <g key={f.name} transform={`translate(0,${HEAD + i * ROW})`}>
                  {f.enum && <title>{`${f.name}: ${f.enum.join(' | ')}`}</title>}
                  <text className={`db-field${f.ref ? ' is-ref' : ''}`} x="14" y={ROW / 2 + 4}>
                    {f.name === '_id' ? '🔑 ' : ''}
                    {f.name}
                  </text>
                  <text className="db-type" x={NODE_W - 14} y={ROW / 2 + 4} textAnchor="end">
                    {f.ref ? `→ ${f.ref}` : f.enum ? `${f.type} · ${f.enum.length} values` : f.type}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default DatabaseDiagram;
