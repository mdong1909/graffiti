/**
 * What can be done to a reference in the editor, in the order its toolbar and its right-click
 * menu both list them: first what changes how it's written (Show as link or card, Show as text),
 * then where it goes (Open, Copy link), then Delete. One list, so the two never drift apart.
 */
import {
  ArrowSquareOutIcon,
  CopyIcon,
  LinkSimpleIcon,
  SquaresFourIcon,
  TextTIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { Editor } from "@tiptap/core";

import type { EditorReference } from "./editorCards.ts";
import { deleteReference, showReferenceAs, showReferenceAsText } from "./editorCards.ts";

export type ReferenceAction = {
  id: "show-as-link" | "show-as-card" | "show-as-text" | "open" | "copy-link" | "delete";
  /** The toolbar's label. */
  label: string;
  /** The right-click menu's label, where it says more than the toolbar has room for. */
  menuLabel?: string | undefined;
  icon: Icon;
  /** Delete: drawn in red, as an icon alone at the toolbar's end. */
  danger?: boolean | undefined;
  run: () => void;
};

/** `reference`'s actions, in order. */
export function referenceActions(
  editor: Editor,
  reference: EditorReference,
): Array<ReferenceAction> {
  const { pos, href } = reference;
  const actions: Array<ReferenceAction> = [];
  if (reference.card) {
    actions.push({
      id: "show-as-link",
      label: "Show as link",
      icon: LinkSimpleIcon,
      run: () => showReferenceAs(editor, pos, "link"),
    });
  } else if (reference.canShowAsCard) {
    actions.push({
      id: "show-as-card",
      label: "Show as card",
      icon: SquaresFourIcon,
      run: () => showReferenceAs(editor, pos, "card"),
    });
  }
  actions.push({
    id: "show-as-text",
    label: "Show as text",
    icon: TextTIcon,
    run: () => showReferenceAsText(editor, pos),
  });
  if (href) {
    actions.push(
      {
        id: "open",
        label: "Open",
        menuLabel: "Open in new tab",
        icon: ArrowSquareOutIcon,
        run: () => window.open(href, "_blank", "noopener"),
      },
      {
        id: "copy-link",
        label: "Copy link",
        icon: CopyIcon,
        run: () => {
          void navigator.clipboard.writeText(new URL(href, window.location.href).href).catch(() => {
            // Refused (no permission, or the page isn't focused); nothing to fall back to.
          });
        },
      },
    );
  }
  actions.push({
    id: "delete",
    label: "Delete",
    icon: TrashIcon,
    danger: true,
    run: () => deleteReference(editor, pos),
  });
  return actions;
}
