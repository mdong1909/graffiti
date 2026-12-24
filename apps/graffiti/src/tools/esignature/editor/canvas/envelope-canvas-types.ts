import type Konva from "konva";
import type { RefObject } from "react";

export type EnvelopeCanvas = {
  stage: RefObject<Konva.Stage | null>;
  pageLayer: RefObject<Konva.Layer | null>;

  scale: number;

  pageNumber: number;

  unscaledViewport: { width: number; height: number };

  scaledViewport: { width: number; height: number };
};

/** The name the field renderer gives a field's group. */
export const FIELD_GROUP_NAME = "field-group";

/**
 * A box in scaled stage coordinates, e.g. from a client rect.
 */
export type EnvelopeCanvasBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};
