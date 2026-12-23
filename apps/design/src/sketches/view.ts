/** `page` with the sketch bar, `phone` framed at a phone's width, `bare` the sketch alone. */
export type SketchView = "page" | "phone" | "bare";

export const parseSketchView = (value: string | undefined): SketchView =>
  value === "phone" || value === "bare" ? value : "page";
