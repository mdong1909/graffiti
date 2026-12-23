import { SketchIconsContext } from "@graffiti/client/sketches/sketchIcons.ts";
import { createElement, use } from "react";

import { NamedIcon } from "../NamedIcon.tsx";

/**
 * A sketch's or collection's mark icon by name: one of the app's own (`SketchIconsContext`), or
 * else one of `@graffiti/ui/namedIcons`. Bold, and sized and colored by what's around it, so
 * inside a `Mark` it draws like the mark's own icon.
 */
export function SketchIcon({ name }: { name: string }) {
  const appIcon = use(SketchIconsContext)[name];
  return appIcon ? createElement(appIcon, { weight: "bold" }) : <NamedIcon name={name} />;
}
