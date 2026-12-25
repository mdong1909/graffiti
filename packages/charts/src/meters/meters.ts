import { limitLevel } from "@graffiti/shared/limitLevel.ts";

import type { ChartColor, ChartPaint } from "../core/paint.ts";

/** One part of what a meter counts: the system prompt, tools, messages. */
export interface MeterPart {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly color: ChartColor;
}

interface MeterBase {
  readonly id: string;
  readonly name: string;
  readonly limit: number;
  /** How its amounts read: "62%", "92.7K". Plain numbers by default. */
  readonly format?: ((value: number) => string) | undefined;
}

/** Something used against a limit, drawn as a line with where it nears it and its pace. */
export interface LimitMeter extends MeterBase {
  readonly kind: "limit";
  readonly used: number;
  /** Where even use would be by now, as a share of the limit. */
  readonly pace?: number | undefined;
  /** When the limit starts over. */
  readonly resetsAt?: number | undefined;
}

/** Something filled by parts against a limit, drawn as segments: a context window. */
export interface PartsMeter extends MeterBase {
  readonly kind: "parts";
  readonly parts: ReadonlyArray<MeterPart>;
}

export type Meter = LimitMeter | PartsMeter;

/** Whether a meter's values read as a share of its limit or as amounts. */
export type MeterShow = "percent" | "amount";

/** What a mark in a meter stands for: one of the caller's meters, or one of its parts. */
export interface MeterDatum {
  /** The meter's id, or `<meter id>:<part id>` for a part, as `selected` takes it. */
  readonly id: string;
  readonly meter: Meter;
  readonly part: MeterPart | null;
}

/** How much a meter has used. */
export function meterUsed(meter: Meter): number {
  return meter.kind === "limit"
    ? meter.used
    : meter.parts.reduce((sum, part) => sum + part.value, 0);
}

/**
 * `value` as a share of a meter's limit, past 1 when over it. A limit of 0 has nothing to share,
 * so any use of it is all of it.
 */
export function limitShare(meter: Meter, value: number): number {
  if (meter.limit > 0) {
    return value / meter.limit;
  }
  return value > 0 ? 1 : 0;
}

/** The share of its limit a meter has used, from 0 to 1. */
export function meterShare(meter: Meter): number {
  return Math.max(0, Math.min(1, limitShare(meter, meterUsed(meter))));
}

/** What a meter's fill says, by meaning: on pace, ahead of it, near its limit, or nearly out. */
export interface MeterState {
  readonly paint: ChartPaint;
  readonly label: string;
}

const NEARLY_OUT: MeterState = { paint: "failing", label: "Nearly out" };
const NEAR: MeterState = { paint: "slow", label: "Near its limit" };
const AHEAD: MeterState = { paint: "slow", label: "Ahead of pace" };
const ON_PACE: MeterState = { paint: { color: "blue" }, label: "On pace" };

export function meterState(share: number, pace: number | undefined): MeterState {
  const level = limitLevel(share);
  if (level !== "ok") {
    return level === "bad" ? NEARLY_OUT : NEAR;
  }
  if (pace !== undefined && share > pace + 0.05) {
    return AHEAD;
  }
  return ON_PACE;
}
