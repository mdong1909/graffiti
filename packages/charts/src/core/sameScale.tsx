import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactElement, ReactNode } from "react";

import type { ChartInterval } from "../internal/scale.ts";
import { createChartStore } from "./internal/store.ts";
import type { ChartStore } from "./internal/store.ts";

/** What one chart measures along one axis, and what it spans by itself. */
interface ChartScale {
  readonly measures: string;
  readonly domain: ChartInterval;
}

type ChartScales = ReadonlyMap<string, ChartScale>;

const NO_SCALES: ChartScales = new Map();
const noSubscription = () => () => {};
const noScales = () => NO_SCALES;

const SameScaleContext = createContext<ChartStore<ChartScales> | null>(null);

/**
 * Draws every chart inside on the scale that fits all of them, so two charts of one thing compare:
 * twice the value is twice as tall in both. They have to be the same kind of chart, in the same
 * units. A place that isn't an amount (a category, a row, a time of day) stays each chart's own, and
 * so does a treemap's area, which always fills its box.
 */
export function SameScale({ children }: { children: ReactNode }): ReactElement {
  const [scales] = useState(() => createChartStore(NO_SCALES));
  return <SameScaleContext.Provider value={scales}>{children}</SameScaleContext.Provider>;
}

/**
 * What an axis spans: its own `domain`, or in a `SameScale` the one that fits every chart that
 * `measures` the same thing. Null measures nothing another chart could share.
 */
export function useSameScale(measures: string | null, domain: ChartInterval): ChartInterval {
  const around = useContext(SameScaleContext);
  const store = measures === null ? null : around;
  const id = useId();
  const [from, to] = domain;
  useLayoutEffect(() => {
    if (store === null || measures === null) {
      return undefined;
    }
    store.set(new Map(store.get()).set(id, { measures, domain: [from, to] }));
    return () => {
      const rest = new Map(store.get());
      rest.delete(id);
      store.set(rest);
    };
  }, [store, measures, id, from, to]);
  const scales = useSyncExternalStore(
    store?.subscribe ?? noSubscription,
    store?.get ?? noScales,
    noScales,
  );
  return useMemo(() => {
    const same = [...scales.values()].filter((scale) => scale.measures === measures);
    return [
      Math.min(from, ...same.map((scale) => scale.domain[0])),
      Math.max(to, ...same.map((scale) => scale.domain[1])),
    ];
  }, [scales, measures, from, to]);
}

/**
 * The top of a value axis that starts at zero, for a chart that rounds its own and places its own
 * gridlines under it.
 */
export function useSameTop(top: number): number {
  return useSameScale("top", [0, top])[1];
}
