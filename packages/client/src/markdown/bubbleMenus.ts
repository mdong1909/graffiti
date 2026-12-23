import type { Editor } from "@tiptap/core";
import { useEffect } from "react";

/**
 * Places a floating toolbar again once what it shows changes. TipTap positions a bubble menu as
 * soon as it shows, before React has drawn the toolbar it holds for the new selection, so a
 * toolbar that grows would keep the place worked out for the old one and run past the window.
 */
export function useRepositionBubbleMenu(editor: Editor, pluginKey: string, shown: unknown) {
  useEffect(() => {
    if (shown !== null && !editor.isDestroyed) {
      editor.view.dispatch(editor.state.tr.setMeta(pluginKey, "updatePosition"));
    }
  }, [editor, pluginKey, shown]);
}
