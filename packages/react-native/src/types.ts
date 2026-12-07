import type { StyleProp, ViewStyle } from 'react-native';
import type { DrawTool, VroomChartCoreProps } from '@vroomchart/types';

// The data/config types are platform-agnostic and live in @vroomchart/types so the
// native and web components share one identical API. Re-exported here so the
// package's public surface (via index.ts) is unchanged.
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
  VroomColor,
  VroomTheme,
  VisibleRange,
  VolumeConfig,
  ChartType,
  PriceScaleMode,
  TransitionEasing,
  IntervalTransition,
  StreamTransition,
  ScrollToLatestOptions,
  ChartControls,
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
  DefaultDrawingStyle,
  ChartMode,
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
  DrawingRect,
  DrawingSelection,
} from '@vroomchart/types';

/**
 * Props for the {@link VroomChart} component. The cross-platform props come
 * from {@link VroomChartCoreProps}; `style` is the React Native flavor.
 */
export type VroomChartProps = VroomChartCoreProps & {
  /** Style for the chart's root view. Defaults to filling the parent. */
  style?: StyleProp<ViewStyle>;
  /**
   * Fired as the user places a drawing on touch, so the host can guide each
   * step ("Move the cursor to the first point", "Tap to place the second
   * point"). `null` once nothing is being placed. React Native only.
   */
  onDrawingProgress?: (progress: DrawingProgress | null) => void;
  /**
   * Receives controls for the drawing being placed, for host buttons such as
   * Done, Undo point and Cancel. Set while mounted, `null` after. React Native
   * only.
   */
  drawingRef?: { current: DrawingDraftControls | null };
};

/**
 * Where the user is in placing a drawing on touch. Line, box and path place
 * points one tap at a time at a cursor the user drags into position; a pencil
 * stroke follows the finger and reports 0 until it is committed.
 */
export type DrawingProgress = {
  /** The tool being used. */
  tool: NonNullable<DrawTool>;
  /** Points placed so far: 0 or 1 for a line or box, 0+ for a path. */
  pointsPlaced: number;
};

/** Controls for the drawing being placed, received through `drawingRef`. */
export type DrawingDraftControls = {
  /**
   * Commit the drawing in progress. Ends a path with the points placed so far
   * (two or more); a line or box with only its first point is dropped.
   * Requests pan mode through `onModeChange` either way.
   */
  finish(): void;
  /** Remove the most recently placed point. No-op when none are placed. */
  undoPoint(): void;
  /** Drop the drawing in progress and request pan mode through `onModeChange`. */
  cancel(): void;
};
