/** The value at `i`, or null where the series is undefined. */
export function valueAt(series: ArrayLike<number> | null | undefined, i: number): number | null {
  const v = series?.[i];
  return v != null && Number.isFinite(v) ? v : null;
}

/** The recompute key for a config: any change to it redraws the indicator. */
export function configKey(config: object | undefined): string {
  return JSON.stringify(config ?? {});
}
