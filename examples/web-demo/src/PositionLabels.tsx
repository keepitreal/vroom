// Labels for the long/short position tool — the consumer scenario
// `onPositionLayout` exists for. vroom paints only the zones and handles; the
// TP/SL readouts, open P&L and risk/reward here are ordinary DOM, positioned
// from the layout the chart reports after every painted frame.

import type { CSSProperties } from 'react';
import type { PositionLayout } from '@vroomchart/react';

// The demo sizes every position to the same fixed risk, like a trader would.
const RISK_AMOUNT = 750;

const card: CSSProperties = {
  position: 'absolute',
  transform: 'translate(-50%, -50%)',
  padding: '4px 8px',
  borderRadius: 6,
  background: 'rgba(19,23,34,0.92)',
  border: '1px solid #2a2e39',
  font: '11px system-ui, sans-serif',
  color: '#d1d4dc',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
  fontVariantNumeric: 'tabular-nums',
  zIndex: 4,
};

const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 4 });

export function PositionLabels({
  positions,
  lastPrice,
}: {
  positions: PositionLayout[];
  lastPrice: number | null;
}) {
  return (
    <>
      {positions.map((p) => {
        const entry = p.entry.price;
        const sign = p.side === 'long' ? 1 : -1;
        const stop = p.stops[p.stops.length - 1]!;
        const target = p.targets[p.targets.length - 1]!;
        const riskPerUnit = Math.abs(entry - stop.price);
        const qty = riskPerUnit > 0 ? RISK_AMOUNT / riskPerUnit : 0;
        const rr = riskPerUnit > 0 ? Math.abs(target.price - entry) / riskPerUnit : 0;
        const pnl = lastPrice != null ? (lastPrice - entry) * sign : null;
        const mid = (p.left + p.right) / 2;
        const level = (
          kind: 'TP' | 'SL',
          l: PositionLayout['targets'][number],
          i: number,
          outward: number,
        ) => {
          const pct = ((l.price - entry) / entry) * 100;
          const amount = Math.abs(l.price - entry) * qty;
          return (
            <div
              key={`${p.id}-${kind}-${i}`}
              data-testid={`position-${kind.toLowerCase()}`}
              style={{ ...card, left: mid, top: l.y + outward * 18 }}
            >
              <span style={{ color: kind === 'TP' ? '#26a69a' : '#ef5350', fontWeight: 600 }}>
                {kind}
                {p[kind === 'TP' ? 'targets' : 'stops'].length > 1 ? i + 1 : ''}
              </span>{' '}
              {fmt(l.price)} · {pct.toFixed(2)}% · Amount {fmt(amount)}
            </div>
          );
        };
        // Labels sit just outside each level line, on the side away from the entry.
        const up = p.side === 'long' ? -1 : 1;
        return (
          <div key={p.id}>
            {p.targets.map((l, i) => level('TP', l, i, up))}
            {p.stops.map((l, i) => level('SL', l, i, -up))}
            <div data-testid="position-entry" style={{ ...card, left: mid, top: p.entry.y }}>
              Risk / reward <b>{rr.toFixed(2)}R</b>
              {' · '}Open P&amp;L{' '}
              <b style={{ color: pnl == null ? undefined : pnl >= 0 ? '#26a69a' : '#ef5350' }}>
                {pnl == null ? '—' : `${pnl >= 0 ? '+' : ''}${fmt(pnl)}`}
              </b>
              {' · '}Qty {fmt(qty)}
            </div>
          </div>
        );
      })}
    </>
  );
}
