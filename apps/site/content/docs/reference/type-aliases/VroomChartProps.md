---
title: "VroomChartProps"
description: "Props for the VroomChart component."
---

```ts
type VroomChartProps = VroomChartCoreProps & {
  drawingRef?: {
     current: DrawingDraftControls | null;
  };
  onDrawingProgress?: (progress) => void;
  style?: StyleProp<ViewStyle>;
};
```

Source: [react-native/src/types.ts:63](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L63)

Props for the [VroomChart](../functions/VroomChart.md) component. The cross-platform props come
from VroomChartCoreProps; `style` is the React Native flavor.

## Type Declaration

| Name | Type | Description | Source |
| ------ | ------ | ------ | ------ |
| `drawingRef?` | \{ `current`: [`DrawingDraftControls`](DrawingDraftControls.md) \| `null`; \} | Receives controls for the drawing being placed, for host buttons such as Done, Undo point and Cancel. Set while mounted, `null` after. React Native only. | [react-native/src/types.ts:77](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L77) |
| `drawingRef.current` | [`DrawingDraftControls`](DrawingDraftControls.md) \| `null` | - | [react-native/src/types.ts:77](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L77) |
| `onDrawingProgress()?` | (`progress`) => `void` | Fired as the user places a drawing on touch, so the host can guide each step ("Move the cursor to the first point", "Tap to place the second point"). `null` once nothing is being placed. React Native only. | [react-native/src/types.ts:71](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L71) |
| `style?` | `StyleProp`\<`ViewStyle`\> | Style for the chart's root view. Defaults to filling the parent. | [react-native/src/types.ts:65](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L65) |
