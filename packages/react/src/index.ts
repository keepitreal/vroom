export { VroomChart } from './VroomChart';
export type { VroomChartProps } from './types';
export {
  classifyTransition,
  inferStepMs,
  timeframeWindow,
  type DataTransition,
} from './dataTransitions';
export type { WasmConfig } from '@vroomchart/core-wasm';
// Envelope (de)serializers for the managed `drawingStore` — exposed for
// consumers who pre-seed a store, import/export drawings, or migrate payloads.
export { serializeDrawings, deserializeDrawings, DRAWINGS_VERSION } from './drawingStorage';
// Drawing undo/redo. Managed mode (`drawingStore`) has history built in — these
// are for controlled mode: `useDrawingHistory` owns the array + stack for you,
// `DrawingHistory` is the bare stack for custom state management.
export { useDrawingHistory, type DrawingHistoryApi } from './useDrawingHistory';
export {
  DrawingHistory,
  DEFAULT_HISTORY_LIMIT,
  type DrawingHistoryEntry,
} from './drawingHistory';

// Re-export the shared API types so web consumers can import everything from
// one package, matching react-native-vroom-chart's surface.
export type {
  Candle,
  CrosshairEvent,
  CrosshairReadout,
  VroomIndicator,
  IndicatorContext,
  IndicatorTheme,
  IndicatorReadout,
  IndicatorScene,
  SceneLayer,
  SceneLayerSlot,
  ScenePrimitive,
  LinePrimitive,
  HistogramPrimitive,
  FillBetweenPrimitive,
  CloudPrimitive,
  ThresholdFillPrimitive,
  HLinePrimitive,
  RectPrimitive,
  TextPrimitive,
  IndicatorLineStyle,
  PaneSpec,
  IndicatorPaneScale,
  VroomTheme,
  VroomColor,
  VisibleRange,
  VolumeConfig,
  LiquidityBand,
  LiquidityConfig,
  PriceLine,
  PriceLinesStyle,
  Footprint,
  FootprintSide,
  FootprintsStyle,
  FootprintEvent,
  CrosshairButtonConfig,
  CrosshairButtonEvent,
  CrosshairConfig,
  CrosshairLineStyle,
  CrosshairMode,
  CrosshairTimeFormat,
  PlotRect,
  ChartMode,
  ChartType,
  PriceScaleMode,
  TransitionEasing,
  IntervalTransition,
  StreamTransition,
  ScrollToLatestOptions,
  ChartControls,
  DrawTool,
  DrawPoint,
  Drawing,
  LineDrawing,
  BoxDrawing,
  PencilDrawing,
  PathDrawing,
  PositionDrawing,
  PositionLevel,
  PositionLayout,
  DrawingStore,
  DrawingRect,
  DrawingSelection,
  DrawingStyle,
  DefaultDrawingStyle,
  DrawingControls,
  UndoRedoState,
  UndoRedoControls,
} from '@vroomchart/types';
