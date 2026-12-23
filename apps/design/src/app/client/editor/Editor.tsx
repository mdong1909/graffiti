import { Pending } from "@graffiti/ui/loading/Pending";
import { PlaceholderShape } from "@graffiti/ui/loading/Placeholder";
import { ReferenceLengthProvider } from "@graffiti/ui/ReferenceLengthProvider";
import type { ReferenceLength } from "@graffiti/ui/ReferenceLengthProvider";
import { lazy } from "react";

import type { GraffitiEditorProps } from "./LoadedEditor.tsx";

const LoadedEditor = lazy(() =>
  import("./LoadedEditor.tsx").then((module) => ({ default: module.LoadedEditor })),
);

/**
 * Graffiti's rich editor for Markdown: type Markdown or `/` to format, `@` to mention someone,
 * select text for a small toolbar. It reads and writes Markdown, the stored format, and shows
 * mentions and link previews as `<Markdown>` does.
 *
 * References draw full and repeats compact; `referenceLength="compact"` draws them all
 * compact, for an editor somewhere tight.
 *
 * TipTap loads only when an editor first shows, and only in the browser; until then the space
 * it takes is a placeholder of the same height. The rest of the page works meanwhile, so the page's
 * note on a long wait, which covers part of it, leaves the editor out.
 */
export function Editor({
  referenceLength = "full",
  ...props
}: GraffitiEditorProps & { referenceLength?: ReferenceLength }) {
  return (
    <Pending
      clientOnly
      detail="none"
      fallback={<PlaceholderShape width="100%" height={(props.minHeight ?? 120) + 2} />}
    >
      <ReferenceLengthProvider length={referenceLength}>
        <LoadedEditor {...props} />
      </ReferenceLengthProvider>
    </Pending>
  );
}
