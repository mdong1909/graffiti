import { defineShortcut } from "@graffiti/ui/shortcuts";
import { ON_A_SKETCH } from "@graffiti/ui/sketches/shortcuts";

/** Closes a sketch's comments panel (`SketchComments`). */
export const CLOSE_SKETCH_COMMENTS = defineShortcut({
  id: "sketch.comments.close",
  keys: "Esc",
  does: "Close comments",
  group: ON_A_SKETCH,
});
