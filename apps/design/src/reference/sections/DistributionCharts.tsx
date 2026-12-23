import { ChartLink } from "@graffiti/charts/core/link.tsx";

import { SectionHeader } from "../Reference.tsx";
import { BoxPlotDemo } from "./engineering/BoxPlotDemo.tsx";
import { CumulativeDistributionDemo } from "./engineering/CumulativeDistributionDemo.tsx";
import { QqPlotDemo } from "./engineering/QqPlotDemo.tsx";
import { RidgelineDemo } from "./engineering/RidgelineDemo.tsx";
import { ViolinDemo } from "./engineering/ViolinDemo.tsx";

/**
 * The distribution charts: how a set of values spreads, as boxes, violins, ridgelines, CDFs, and
 * QQ plots. Every demo reads the same made-up latency per route and per release, inside one
 * `ChartLink`, so hovering a route or a release in one chart lights it in the others.
 */
export function DistributionCharts() {
  return (
    <ChartLink>
      <SectionHeader
        title="Distribution charts"
        description="How a set of values spreads, drawn through the canvas core in @graffiti/charts. Every chart here reads the same latency per route and per release, and they share a ChartLink, so hovering a route or a release in one lights it in the others."
      />
      <BoxPlotDemo />
      <ViolinDemo />
      <RidgelineDemo />
      <CumulativeDistributionDemo />
      <QqPlotDemo />
    </ChartLink>
  );
}
