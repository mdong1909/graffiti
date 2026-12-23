import type { ComponentType } from "react";

import { SectionHeader } from "../Reference.tsx";
import { BarsDemo } from "./engineering/BarsDemo.tsx";
import { BudgetBurnDemo } from "./engineering/BudgetBurnDemo.tsx";
import { CallersAndCalleesDemo } from "./engineering/CallersAndCalleesDemo.tsx";
import { CiGanttDemo } from "./engineering/CiGanttDemo.tsx";
import { CoreDemos } from "./engineering/CoreDemos.tsx";
import { EventLanesDemo } from "./engineering/EventLanesDemo.tsx";
import { FlameChartDemo } from "./engineering/FlameChartDemo.tsx";
import { FlameGraphDemo } from "./engineering/FlameGraphDemo.tsx";
import { HistogramDemo } from "./engineering/HistogramDemo.tsx";
import { LatencyHeatmapDemo } from "./engineering/LatencyHeatmapDemo.tsx";
import { LinesAndAreasDemo } from "./engineering/LinesAndAreasDemo.tsx";
import { LogViewerDemo } from "./engineering/LogViewerDemo.tsx";
import { MetersDemo } from "./engineering/MetersDemo.tsx";
import { PercentileBandsDemo } from "./engineering/PercentileBandsDemo.tsx";
import { SankeyDemo } from "./engineering/SankeyDemo.tsx";
import { ScatterDemo } from "./engineering/ScatterDemo.tsx";
import { ServiceMapDemo } from "./engineering/ServiceMapDemo.tsx";
import { StatusMatrixDemo } from "./engineering/StatusMatrixDemo.tsx";
import { TaskGraphDemo } from "./engineering/TaskGraphDemo.tsx";
import { TraceWaterfallDemo } from "./engineering/TraceWaterfallDemo.tsx";
import { TreemapDemo } from "./engineering/TreemapDemo.tsx";

/** The engineering page's demos, in order; chartIds.test.tsx renders each on its own. */
export const ENGINEERING_DEMOS: ReadonlyArray<ComponentType> = [
  CoreDemos,
  LinesAndAreasDemo,
  BarsDemo,
  ScatterDemo,
  MetersDemo,
  HistogramDemo,
  TraceWaterfallDemo,
  LogViewerDemo,
  EventLanesDemo,
  PercentileBandsDemo,
  LatencyHeatmapDemo,
  BudgetBurnDemo,
  StatusMatrixDemo,
  FlameChartDemo,
  FlameGraphDemo,
  CallersAndCalleesDemo,
  ServiceMapDemo,
  CiGanttDemo,
  TaskGraphDemo,
  TreemapDemo,
  SankeyDemo,
];

/** The engineering charts: canvas primitives on one shared core, each on made-up data. */
export function EngineeringCharts() {
  return (
    <>
      <SectionHeader
        title="Engineering charts"
        description="Charts for traces, logs, profiles, lanes, and maps, drawn on canvas at the screen’s pixel density through one host in @graffiti/charts/core. Each zooms, pans, and takes the arrow keys, and inside a TimeSync or ChartLink shares its time and selection with the charts around it."
      />
      {ENGINEERING_DEMOS.map((Demo) => (
        <Demo key={Demo.name} />
      ))}
    </>
  );
}
