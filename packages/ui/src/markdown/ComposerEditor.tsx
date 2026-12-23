import type { IslandPicker } from "@graffiti/client/markdown/islandPicker.ts";
import type { Editor } from "@tiptap/core";
import { useState } from "react";

import { MarkdownEditor } from "./MarkdownEditor.tsx";
import type { MentionSource } from "./MarkdownEditor.tsx";

/**
 * Composer's field: the Markdown editor, bare, without `/` blocks or images of its own, loaded
 * lazily by `Composer`. The editor keeps its own document, so a `value` set from outside (cleared
 * after Send, restored after a failure) starts it again from that Markdown.
 */
export function ComposerEditor({
  value,
  onChange,
  onSubmit,
  placeholder,
  autoFocus,
  readOnly,
  minHeight,
  pickers,
  mentions,
  onFiles,
  onReady,
}: {
  value: string;
  onChange: (markdown: string) => void;
  /** ⌘Enter in the field, which the editor answers before its own line break. */
  onSubmit: () => void;
  placeholder: string | undefined;
  autoFocus: boolean;
  readOnly: boolean;
  minHeight: number;
  pickers: ReadonlyArray<IslandPicker> | undefined;
  mentions: MentionSource | null | undefined;
  onFiles: ((files: ReadonlyArray<File>) => boolean) | undefined;
  /** The editor, each time it starts, for `Composer`'s handle. */
  onReady: (editor: Editor) => void;
}) {
  // What the editor shows, and a count that starts it again when `value` changes from outside.
  const [shown, setShown] = useState({ value, generation: 0 });
  if (value !== shown.value) {
    setShown({ value, generation: shown.generation + 1 });
  }
  return (
    <div
      onPasteCapture={(event) => {
        const files = [...event.clipboardData.files];
        if (files.length > 0 && onFiles?.(files)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <MarkdownEditor
        key={shown.generation}
        defaultValue={shown.value}
        onChange={(markdown) => {
          setShown((current) => ({ ...current, value: markdown }));
          onChange(markdown);
        }}
        onSubmit={onSubmit}
        placeholder={placeholder}
        autoFocus={autoFocus || shown.generation > 0}
        readOnly={readOnly}
        minHeight={minHeight}
        pickers={pickers}
        mentions={mentions}
        onReady={onReady}
        images={null}
        blocks={false}
        bare
        aria-label={placeholder ?? "Message"}
      />
    </div>
  );
}
