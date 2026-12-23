import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";

import { FORMAT_MENU, hasFormattableSelection } from "./editorLinks.ts";
import { FormatToolbar } from "./FormatToolbar.tsx";

/** The formatting toolbar, floating over selected text that can be formatted. */
export function EditorBubbleMenu({ editor }: { editor: Editor }) {
  return (
    <BubbleMenu
      editor={editor}
      pluginKey={FORMAT_MENU}
      options={{ placement: "top", offset: 8 }}
      shouldShow={({ editor: current, view }) =>
        hasFormattableSelection(current) &&
        (view.hasFocus() || (view.dom.parentElement?.contains(document.activeElement) ?? false))
      }
    >
      <FormatToolbar editor={editor} />
    </BubbleMenu>
  );
}
