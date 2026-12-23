import type { LimitMeter } from "@graffiti/charts/meters/meters.ts";
import { Meters } from "@graffiti/charts/meters/Meters.tsx";
import { amountText } from "@graffiti/shared/admin/scopes.ts";
import type { SettingMeter } from "@graffiti/shared/admin/scopes.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import type { ReactElement } from "react";

/** A level's use against each of its limits, as amounts. */
export function LevelMeters({ meters }: { meters: ReadonlyArray<SettingMeter> }): ReactElement {
  const formats = numberFormats(useTimeClock().region);
  const limitMeter = (meter: SettingMeter): LimitMeter => ({
    kind: "limit",
    id: meter.field,
    name: meter.label,
    used: meter.used,
    limit: meter.limit,
    format: meter.unit === null ? undefined : (value) => amountText(formats, meter.unit, value),
  });
  return (
    <Meters label="Usage against limits" meters={meters.map(limitMeter)} initialShow="amount" />
  );
}
