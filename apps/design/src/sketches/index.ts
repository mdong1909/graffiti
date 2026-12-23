import type { SketchModule } from "./sketch";
import { listSketches } from "./sketch";

// Eager, so the server's HTML carries each sketch's CSS.
const SKETCHES = listSketches(import.meta.glob<SketchModule>("./*/*.tsx", { eager: true }));

export const getToolSketches = (tool: string) => SKETCHES.filter((sketch) => sketch.tool === tool);

export const findSketch = (tool: string, name: string) =>
  SKETCHES.find((sketch) => sketch.tool === tool && sketch.name === name) ?? null;
