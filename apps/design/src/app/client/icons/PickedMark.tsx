import type { CSSProperties, ReactElement } from "react";

import type { PickedIconCode } from "../../shared/icon-code.ts";
import { pickableMark } from "./markIcons.ts";

/**
 * A service's, product's, or VoidZero's mark as a picked icon, loaded apart from `PickedIcon` so
 * a page loads these registries only once it draws one. An id no set has shows as its text.
 */
export default function PickedMark({
  icon,
  code,
  box,
}: {
  icon: PickedIconCode;
  code: string;
  box: CSSProperties;
}): ReactElement {
  const mark = pickableMark(icon.set, icon.name);
  if (!mark) {
    return <>{`:${code}:`}</>;
  }
  const MarkIcon = mark.icon;
  return (
    <span role="img" aria-label={mark.label} style={{ ...box, display: "inline-grid" }}>
      <MarkIcon size="100%" aria-hidden />
    </span>
  );
}
