import { defineShortcut, defineShortcutGroup, useShortcut } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { Modal } from "@mantine/core";
import { GlobeHemisphereWestIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { createContext, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";

/** Opens the search dialog: ⌘K (Ctrl+K elsewhere), from anywhere, text fields included. */
export const GO_TO_ANYTHING = defineShortcut({
  id: "go-to-anything",
  keys: "mod+K",
  does: "Go to anything",
  icon: MagnifyingGlassIcon,
  // The same id as an app's own Anywhere group, so lists show them as one.
  group: defineShortcutGroup({
    id: "anywhere",
    label: "Anywhere",
    icon: GlobeHemisphereWestIcon,
    color: "plum",
    where: "anywhere",
  }),
});

const OpenSearchDialog = createContext<() => void>(() => {});

/** Opens the search dialog, for a button such as the sidebar's Go to anything. */
export function useOpenSearchDialog(): () => void {
  return useContext(OpenSearchDialog);
}

export interface SearchDialogProps {
  /**
   * The app's search, the same one its header would show, given a function that closes the
   * dialog: a `SearchBox` with `layout="inline"` and its options. Mounted only while the dialog is
   * open, so it starts from an empty query and reads only then. Null turns the dialog off, for
   * nobody signed in.
   */
  search: ((close: () => void) => ReactNode) | null;
  /** The dialog's accessible name. */
  label?: string | undefined;
  /**
   * What opens and closes it from the keyboard: `GO_TO_ANYTHING` unless the app declares its own
   * (its own group, other keys), or null for none.
   */
  shortcut?: Shortcut | null | undefined;
  /** The app, which opens the dialog with `useOpenSearchDialog`. */
  children: ReactNode;
}

/**
 * Search in a dialog, for an app with no search box in its header: ⌘K (`GO_TO_ANYTHING`) opens or
 * closes it anywhere, and anything under it that calls `useOpenSearchDialog` opens it. Going to
 * another page closes it.
 */
export function SearchDialog({
  search,
  label = "Go to anything",
  shortcut = GO_TO_ANYTHING,
  children,
}: SearchDialogProps) {
  const { path } = useRouter();
  // The page it was opened on, so going to another closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const opened = search !== null && openedOn === path;
  const close = () => setOpenedOn(null);
  const content = useRef<HTMLDivElement>(null);

  // The page's binding opens it. Once open, the dialog is the topmost layer and owns the keys, so
  // the same keys close it through a binding on that layer.
  const keyed = search !== null && shortcut !== null;
  useShortcut(shortcut ?? GO_TO_ANYTHING, () => setOpenedOn(path), {
    when: keyed && !opened,
    inText: true,
  });
  useShortcut(shortcut ?? GO_TO_ANYTHING, close, {
    when: keyed && opened,
    layer: content,
    inText: true,
  });

  return (
    <OpenSearchDialog value={() => setOpenedOn(path)}>
      {children}
      {search && (
        <Modal.Root opened={opened} onClose={close} size="lg" yOffset="12vh">
          <Modal.Overlay />
          <Modal.Content ref={content} aria-label={label}>
            <Modal.Body p={0}>{opened && search(close)}</Modal.Body>
          </Modal.Content>
        </Modal.Root>
      )}
    </OpenSearchDialog>
  );
}
