import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";

import { settingEnd } from "./edit.ts";
import type { SettingEnd } from "./edit.ts";

/** When a value ends, with its day in the reader's own time zone; null for one with no end. */
export function useSettingEnd(at: number | null): SettingEnd | null {
  const now = useNow();
  const clock = useTimeClock();
  return at === null ? null : settingEnd(at, now ?? at, clock);
}
