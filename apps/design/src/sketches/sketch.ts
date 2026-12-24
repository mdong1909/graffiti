import type { BadgeTone } from "@graffiti/ui/Badge";
import type { ComponentType } from "react";

/** What a sketch file says about itself, in its `sketch` export. */
export type SketchInfo = {
  title: string;
  /** The idea, in a sentence. */
  summary: string;
  /** What it gives up, so sketches of one page can be weighed against each other. */
  tradeOff: string;
  /** The components `@graffiti/ui` would gain if it's picked. */
  adds?: ReadonlyArray<string>;
  /**
   * What it is one answer to, such as "Long form". Sketches of a tool that share it take one place in
   * the lists, with an A, B, C toggle between them.
   */
  alternativesFor?: string;
  /** It draws the app's shell itself, so `?view=bare` leaves this app's own out. */
  hasOwnShell?: boolean;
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

/** One place in a tool's lists: a sketch, or several that answer the same question. */
export type SketchGroup = {
  title: string;
  /** In the order of their letters. */
  sketches: ReadonlyArray<SketchEntry>;
};

type SketchStatus = keyof typeof SKETCH_STATUSES;

/** The mirror is what the app has now. A draft is still being drawn, a proposal is ready for a decision. */
export const SKETCH_STATUSES = {
  mirror: { label: "In the app", tone: "neutral" },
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

/** One tool's sketches, with the alternatives for the same thing together. */
export const groupSketches = (sketches: ReadonlyArray<SketchEntry>): Array<SketchGroup> => {
  const groups = Map.groupBy(
    sketches,
    ({ name, sketch }) => sketch.alternativesFor ?? `sketch:${name}`,
  );

  return [...groups.values()].map((entries) => ({
    title: entries[0]?.sketch.alternativesFor ?? entries[0]?.sketch.title ?? "",
    sketches: entries,
  }));
};

/** What an alternative goes by: "A", "B", "C". */
export const getLetter = (index: number) => String.fromCodePoint(65 + index);
