import { tintText } from "@graffiti/shared/theme/color.ts";
import { lazy, Suspense } from "react";
import type { CSSProperties, ReactElement } from "react";

import { parseIconCode } from "../../shared/icon-code.ts";

const PickedMark = lazy(() => import("./PickedMark.tsx"));

/**
 * An icon someone picked, drawn from its code (`brand-jira`, `brand-jira-orange`): a service's,
 * product's, or VoidZero's mark, from the registry that draws it, loaded on its own. It's the
 * color of what's around it unless the code names one. A code that isn't an icon, or names one
 * that doesn't exist, shows as its text, `:brand-nope:`.
 */
export function PickedIcon({
  code,
  size = "1.15em",
  style,
}: {
  /** The code without its colons. */
  code: string;
  /** Its width and height, `1.15em` by default to sit in a line of text. */
  size?: number | string;
  style?: CSSProperties | undefined;
}): ReactElement {
  const icon = parseIconCode(code);
  if (!icon) {
    return <>{`:${code}:`}</>;
  }
  const box: CSSProperties = {
    display: "inline-block",
    flex: "none",
    width: size,
    height: size,
    verticalAlign: typeof size === "string" ? "-0.2em" : undefined,
    color: icon.color ? tintText(icon.color) : undefined,
    ...style,
  };
  return (
    <Suspense fallback={<span style={box} />}>
      <PickedMark icon={icon} code={code} box={box} />
    </Suspense>
  );
}
