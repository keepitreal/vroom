import type { LiquidationHeatmapHoverEvent } from '@vroomchart/liquidation-heatmap';

const TOOLTIP_W = 216;
const TOOLTIP_H = 112;
const OFFSET = 12;

function formatUsd(v: number): string {
  if (v >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

function formatPrice(p: number): string {
  if (p >= 1000) return p.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (p >= 1) return p.toFixed(2);
  return p.toFixed(5);
}

export function LiquidationHeatmapTooltip({
  hover,
}: {
  hover: LiquidationHeatmapHoverEvent | null;
}) {
  if (!hover || !hover.active || !hover.bin || !hover.priceRange || !hover.point || !hover.pane) {
    return null;
  }

  const { point, pane, bin, priceRange, totalNotional, timeMs } = hover;
  const flipX = point.x + OFFSET + TOOLTIP_W > pane.right;
  const left = flipX
    ? Math.max(pane.left + 8, point.x - OFFSET - TOOLTIP_W)
    : Math.min(pane.right - TOOLTIP_W - 8, point.x + OFFSET);
  const top = Math.max(
    pane.top + 8,
    Math.min(pane.bottom - TOOLTIP_H - 8, point.y - TOOLTIP_H / 2),
  );

  const stamp = timeMs != null ? new Date(timeMs).toISOString().slice(0, 16).replace('T', ' ') : '';

  return (
    <div
      data-testid="liquidation-heatmap-tooltip"
      style={{
        position: 'absolute',
        left,
        top,
        width: TOOLTIP_W,
        pointerEvents: 'none',
        zIndex: 20,
        padding: '8px 10px',
        borderRadius: 6,
        background: 'rgba(13, 17, 23, 0.94)',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        color: '#e6edf3',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 11,
        lineHeight: 1.45,
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
      }}
    >
      <div style={{ color: '#8b949e', marginBottom: 4 }}>{stamp} UTC</div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ color: '#8b949e' }}>Price</span>
        <span>
          {formatPrice(priceRange.bottom)} – {formatPrice(priceRange.top)}
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
        <span style={{ color: '#8b949e' }}>Total Liq</span>
        <span style={{ color: '#fde725' }}>{formatUsd(totalNotional)}</span>
      </div>
      {bin.longNotional > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: '#26a69a' }}>Longs</span>
          <span>
            {formatUsd(bin.longNotional)}
            {bin.longCount != null ? ` (${bin.longCount})` : ''}
          </span>
        </div>
      )}
      {bin.shortNotional > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: '#ef5350' }}>Shorts</span>
          <span>
            {formatUsd(bin.shortNotional)}
            {bin.shortCount != null ? ` (${bin.shortCount})` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
