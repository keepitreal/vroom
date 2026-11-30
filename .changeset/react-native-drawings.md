---
'react-native-vroom-chart': minor
---

Add drawings on React Native: line, box, path and pencil, through the same controlled props as web (`mode`, `tool`, `drawingStyle`, `drawings`, `onDrawingComplete`, `onDrawingChange`, `onSelectionChange`, `onModeChange`). Line, box and path are placed at a cursor the user drags into position, one tap per point, with a live preview; a pencil stroke follows the finger. In pan mode a tap selects a drawing, and a drag on its handles or body reshapes or moves it. `onDrawingProgress` reports the points placed so far so the host can guide each step, and `drawingRef` exposes `finish`, `undoPoint` and `cancel` for host buttons.
