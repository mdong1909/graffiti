import type { IconProps } from "@phosphor-icons/react";
import { createElement, Suspense, use } from "react";
import type { ReactNode } from "react";

import { isIconName, loadIcon } from "./namedIcons.ts";

/**
 * A Phosphor icon from `namedIcons` by the name data stores (`"Rocket"`), bold, fetched on its own
 * the first time it's drawn. On a full page load the server's icon stays until its code arrives;
 * after that, `fallback` stands in while one that hasn't been drawn yet loads, and for a name
 * that's no longer in the set. Without `size` or `color` it takes them from around it, so inside a
 * `Mark` it's drawn like the mark's own icon.
 */
export function NamedIcon({
  name,
  size,
  color,
  fallback = null,
}: {
  name: string;
  size?: number | undefined;
  color?: string | undefined;
  fallback?: ReactNode;
}) {
  // Always a boundary, loaded or not, so the server's tree and the browser's match.
  return (
    <Suspense fallback={fallback}>
      <LoadedIcon name={name} size={size} color={color} fallback={fallback} />
    </Suspense>
  );
}

/** The icon by name, suspending the first time one is drawn. */
function LoadedIcon({
  name,
  size,
  color,
  fallback,
}: {
  name: string;
  size: number | undefined;
  color: string | undefined;
  fallback: ReactNode;
}) {
  if (!isIconName(name)) {
    return fallback;
  }
  // Always through `use`, with the one promise per name, so a render that suspended reads the
  // same promise when it retries; React keeps its result, so a loaded icon doesn't suspend again.
  const iconComponent = use(loadIcon(name));
  if (!iconComponent) {
    return fallback;
  }
  const props: IconProps = { weight: "bold" };
  if (size !== undefined) {
    props.size = size;
  }
  if (color !== undefined) {
    props.color = color;
  }
  return createElement(iconComponent, props);
}
