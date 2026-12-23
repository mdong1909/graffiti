import { autoUpdate, computePosition, flip, hide, offset, shift } from "@floating-ui/dom";
import type {
  SuggestionState,
  SuggestionStore,
} from "@graffiti/client/markdown/editorSuggestions.ts";
import { Portal } from "@mantine/core";
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

/**
 * A suggestion menu placed under the typed trigger while it's open, drawn by `children` from
 * the menu's state. It follows the caret as anything around the editor scrolls, hides while
 * the caret is scrolled out of sight, and flips above it near the bottom of the window.
 */
export function EditorSuggestionPopover<Item>({
  store,
  children,
}: {
  store: SuggestionStore<Item>;
  children: (state: SuggestionState<Item>) => ReactNode;
}) {
  const state = useSyncExternalStore(store.subscribe, store.get, () => null);
  const floating = useRef<HTMLDivElement>(null);
  const open = state !== null;
  const rect = state?.rect;
  const anchor = state?.anchor;

  useEffect(() => {
    const element = floating.current;
    if (!open || !element || !rect || !anchor) {
      return;
    }
    // The editor as context, so scrolling any container around it moves the menu along.
    const reference = {
      getBoundingClientRect: () => rect() ?? new DOMRect(),
      contextElement: anchor,
    };
    return autoUpdate(reference, element, () => {
      void computePosition(reference, element, {
        placement: "bottom-start",
        strategy: "fixed",
        middleware: [offset(6), flip(), shift({ padding: 8 }), hide()],
      }).then(({ x, y, middlewareData }) => {
        element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        // Out of sight with the caret, rather than left floating over whatever scrolled under.
        element.style.visibility = middlewareData.hide?.referenceHidden ? "hidden" : "visible";
      });
    });
  }, [open, rect, anchor]);

  if (!state) {
    return null;
  }
  return (
    <Portal>
      <div
        ref={floating}
        style={{ position: "fixed", top: 0, left: 0, zIndex: 300, visibility: "hidden" }}
      >
        {children(state)}
      </div>
    </Portal>
  );
}
