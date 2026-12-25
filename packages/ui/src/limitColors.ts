import type { LimitLevel } from "@graffiti/shared/limitLevel.ts";
import type { MantineColor } from "@mantine/core";

import { toneColor } from "./Badge.tsx";

/** A limit's color at each level (`limitLevel`), wherever a limit is drawn outside a chart. */
export const LIMIT_COLORS: Readonly<Record<LimitLevel, MantineColor>> = {
  ok: toneColor("info"),
  warn: toneColor("warning"),
  bad: toneColor("danger"),
};
