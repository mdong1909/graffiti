import { SprayBottleIcon } from "@phosphor-icons/react";

import { Mark } from "./Mark.tsx";
import type { MarkSize } from "./Mark.tsx";

/** Graffiti's own mark: the spray bottle in plum. Beside its name it's decorative; alone, give it a `label`. */
export function GraffitiMark({
  size,
  label,
}: {
  size?: MarkSize | undefined;
  label?: string | undefined;
}) {
  return <Mark color="plum" icon={SprayBottleIcon} size={size} label={label} />;
}
