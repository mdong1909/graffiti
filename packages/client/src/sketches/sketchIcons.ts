import type { SketchIconMap } from "@graffiti/shared/sketches/sketch.ts";
import { createContext } from "react";

/** The app's own sketch icons, provided around the sketch pages so their marks can draw them. */
export const SketchIconsContext = createContext<SketchIconMap>({});
