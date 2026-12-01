// The layer + pane wire format: what the indicator host hands a chart handle
// (core-wasm on the web, JSI on React Native). A field-for-field mirror of the
// C structs in packages/core/include/vroom/vroom_chart.h's Layers section, in
// camelCase with colors packed as 0xAARRGGBB and the enums as their numbers.
// Internal — consumers write an IndicatorScene and the host translates.

/** Mirrors `VroomPane`. `scaleMode` is a `VroomPaneScaleMode`. */
export type PaneWire = {
  id: string;
  scaleMode: number;
  min: number;
  max: number;
  pad: number;
  decimals: number;
  caption: string;
  peakLabel: boolean;
};

/**
 * Mirrors `VroomPrimitive`. `kind` is a `VroomPrimitiveKind`, `flags` a
 * `VroomPrimitiveFlags` mask. Fields a kind doesn't read may be omitted.
 */
export type PrimitiveWire = {
  kind: number;
  values?: Float64Array;
  values2?: Float64Array;
  breaks?: Uint8Array;
  shiftSlots?: number;
  color?: number;
  color2?: number;
  color3?: number;
  color4?: number;
  width?: number;
  opacity?: number;
  lineStyle?: number;
  level?: number;
  level2?: number;
  flags?: number;
  t0?: number;
  t1?: number;
  t2?: number;
  y0?: number;
  y1?: number;
  fontSize?: number;
  text?: string;
};

/** Mirrors `VroomLayer`. `slot` is a `VroomLayerSlot`; no `pane` = the price pane. */
export type LayerWire = {
  id: string;
  pane?: string;
  slot: number;
  futureSlots: number;
  primitives: PrimitiveWire[];
};

/** The layer calls every chart handle implements. */
export type LayerTarget = {
  setPanes(panes: PaneWire[]): void;
  setLayer(layer: LayerWire): void;
  removeLayer(id: string): void;
  clearLayers(): void;
};
