/** Built-in perceptually ordered heatmap color scales. */
export type LiquidationHeatmapPalette = 'viridis' | 'magma' | 'thermal';

/** Transfer curve mapping raw notional ratio (`total / intensityCap`) into `[0, 1]`. */
export type LiquidationHeatmapIntensityScale = 'sqrt' | 'log' | 'linear';

/** Configuration options for `liquidationHeatmap`. */
export type LiquidationHeatmapConfig = {
  /** Unique indicator id. Default `'liquidation-heatmap'`. */
  id?: string;
  /**
   * Built-in color scale preset or custom array of `#rrggbb` hex stops
   * ordered from low to high intensity. Default `'viridis'`.
   */
  palette?: LiquidationHeatmapPalette | readonly string[];
  /** Fill opacity at maximum intensity (0–1). Default `0.62`. */
  maxOpacity?: number;
  /** Fill opacity at the minimum visible intensity (0–1). Default `0.06`. */
  minOpacity?: number;
  /**
   * Skip bins whose total notional is below this fraction of the intensity cap
   * (0–1). Default `0.02`.
   */
  minIntensityRatio?: number;
  /**
   * Number of discrete color/opacity tiers used to coalesce horizontally
   * adjacent cells of the same intensity into single bands. Default `12`.
   */
  colorLevels?: number;
  /**
   * Percentile cap in `(0, 1]` used as the full-intensity ceiling so a single
   * extreme outlier bin does not wash out the rest of the map. Default `0.98`.
   */
  intensityCapPercentile?: number;
  /**
   * Transfer curve mapping normalized notional ratio (`total / intensityCap`)
   * into `[0, 1]` color and opacity tiers. Sub-linear scales (`'sqrt'`, `'log'`)
   * keep mid-tier liquidation clusters readable when heavy-tailed outlier bins
   * dominate the ceiling. Default `'sqrt'`.
   */
  intensityScale?: LiquidationHeatmapIntensityScale;
  /**
   * When true, extends the rightmost column past the chart's right edge so the
   * most recent liquidation bands stretch all the way to the y-axis even when
   * panning backward in time. Default `true`.
   */
  extendLatest?: boolean;
  /**
   * Optional integer factor (>= 1) to merge adjacent price bins into wider
   * consolidated bands by summing their notionals and counts. Default `1`.
   */
  priceGroupFactor?: number;
  /**
   * Optional integer factor (>= 1) to consolidate consecutive time columns
   * into wider columns (preserving peak bin notional across each group).
   * Default `1`.
   */
  timeGroupFactor?: number;
  /**
   * Optional explicit cache key for `VroomIndicator.key`. When omitted, a
   * compact fingerprint is derived automatically from `data` and `config`.
   */
  key?: string;
};
