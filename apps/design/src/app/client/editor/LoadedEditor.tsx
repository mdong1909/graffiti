import { MarkdownEditor } from "@graffiti/ui/markdown/MarkdownEditor";
import type { MarkdownEditorProps } from "@graffiti/ui/markdown/MarkdownEditor";

export type GraffitiEditorProps = Omit<
  MarkdownEditorProps,
  "islands" | "mentions" | "pickers" | "images" | "pasteLink"
>;

/**
 * `@graffiti/ui/markdown`'s editor, with Graffiti's islands, references on `@`, company emoji on `:`,
 * images, and pasted links from `GraffitiMarkdownProvider` in the root layout. Loaded lazily by
 * `Editor`, so TipTap stays out of pages that only read.
 */
export function LoadedEditor(props: GraffitiEditorProps) {
  return <MarkdownEditor {...props} />;
}
