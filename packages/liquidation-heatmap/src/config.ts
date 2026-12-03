/** Built-in perceptually ordered heatmap color scales. */
export type LiquidationHeatmapPalette = 'viridis' | 'magma' | 'thermal';

/** Configuration options for `liquidationHeatmap`. */
export type LiquidationHeatmapConfig = {
  /** Unique indicator id. Default `'liquidation-heatmap'`. */
  id?: string;
  /**
   * Built-in color scale preset or custom array of `#rrggbb` hex stops
   * ordered from low to high intensity. Default `'viridis'`.
   */
  palette?: LiquidationHeatmapPalette | readonly string[];
  /** Fill opacity at maximum intensity (0–1). Default `0.85`. */
  maxOpacity?: number;
  /** Fill opacity at the minimum visible intensity (0–1). Default `0.12`. */
  minOpacity?: number;
  /**
   * Skip bins whose total notional is below this fraction of the intensity cap
   * (0–1). Default `0.02`.
   */
  minIntensityRatio?: number;
  /**
   * Number of discrete color/opacity tiers used to coalesce horizontally
   * adjacent cells of the same intensity into single bands. Default `24`.
   */
  colorLevels?: number;
  /**
   * Percentile cap in `(0, 1]` used as the full-intensity ceiling so a single
   * extreme outlier bin does not wash out the rest of the map. Default `0.98`.
   */
  intensityCapPercentile?: number;
  /**
   * When true, extends the rightmost column to the right edge of the newest
   * candle if the newest candle is later than the column's natural end.
   * Default `true`.
   */
  extendLatest?: boolean;
  /**
   * Optional explicit cache key for `VroomIndicator.key`. When omitted, a
   * compact fingerprint is derived automatically from `data` and `config`.
   */
  key?: string;
};
