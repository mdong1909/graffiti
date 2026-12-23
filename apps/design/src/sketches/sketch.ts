import type { BadgeTone } from "@graffiti/ui/Badge";
import type { ComponentType } from "react";

/** What a sketch file says about itself, in its `sketch` export. */
export type SketchInfo = {
  title: string;
  /** The idea, in a sentence. */
  summary: string;
  /** What it gives up, so sketches of one page can be weighed against each other. */
  tradeOff: string;
  status: SketchStatus;
  /** Its place among its tool's sketches. */
  order: number;
};

/** A sketch file: `src/sketches/<tool>/<name>.tsx`. */
export type SketchModule = {
  sketch: SketchInfo;
  Sketch: ComponentType;
};

export type SketchEntry = SketchModule & {
  tool: string;
  name: string;
  href: string;
};

type SketchStatus = keyof typeof SKETCH_STATUSES;

/** A draft is still being drawn, a proposal is ready for a decision. */
export const SKETCH_STATUSES = {
  draft: { label: "Draft", tone: "neutral" },
  proposed: { label: "Proposed", tone: "info" },
  approved: { label: "Approved", tone: "positive" },
} satisfies Record<string, { label: string; tone: BadgeTone }>;

/** Every sketch from the files' paths (`./feed/by-day.tsx`), in the order its tool shows them. */
export const listSketches = (modules: Readonly<Record<string, SketchModule>>): Array<SketchEntry> =>
  Object.entries(modules)
    .map(([path, module]) => {
      const [, tool = "", file = ""] = path.split("/");
      const name = file.replace(/\.tsx$/, "");

      return {
        ...module,
        tool,
        name,
        href: `/tools/${tool}/${name}`,
      };
    })
    .toSorted((a, b) => a.sketch.order - b.sketch.order);
