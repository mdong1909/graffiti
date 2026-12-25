import { acceptsType } from "@graffiti/shared/upload/accept.ts";
import { useEffect, useState } from "react";

import { useLatestRef } from "../hooks/use-latest-ref.ts";

const BLOCKING_DIALOG = '[aria-modal="true"]:not([data-takes-page-drops])';

type FileDrag = {
  state: "over" | "refused";
  /** How many files are over the window, or 0 in a browser that doesn't say until they're dropped. */
  count: number;
};

/**
 * Takes files dropped anywhere in the window, and gives the drag that's over it now. A drop zone
 * inside the page keeps its own drops. While `disabled` or under an open dialog nothing is taken,
 * but the browser is still kept from opening the file in place of the page. A side panel that leaves
 * the page usable is marked `data-takes-page-drops`, because Mantine calls every drawer modal.
 */
export const useWindowFileDrop = ({
  accept,
  disabled = false,
  onFiles,
}: {
  /** As a file input's: `application/pdf`, `image/*`, `.har`. */
  accept?: string | undefined;
  disabled?: boolean | undefined;
  onFiles: (files: Array<File>) => void;
}): FileDrag | null => {
  const [drag, setDrag] = useState<FileDrag | null>(null);
  const latest = useLatestRef({ accept, disabled, onFiles });

  useEffect(() => {
    const isBlocked = () =>
      latest.current.disabled || document.querySelector(BLOCKING_DIALOG) !== null;

    const onDragOver = (event: DragEvent) => {
      const transfer = event.dataTransfer;
      if (!transfer?.types.includes("Files")) {
        return;
      }
      if (event.defaultPrevented) {
        setDrag(null);
        return;
      }
      event.preventDefault();
      if (isBlocked()) {
        transfer.dropEffect = "none";
        setDrag(null);
        return;
      }
      const files = [...transfer.items].filter((item) => item.kind === "file");
      const state = files.every((item) => acceptsType(latest.current.accept, item.type))
        ? "over"
        : "refused";
      transfer.dropEffect = state === "over" ? "copy" : "none";
      // A drag fires this many times a second, so an unchanged one keeps its object.
      setDrag((current) =>
        current?.state === state && current.count === files.length
          ? current
          : { state, count: files.length },
      );
    };

    const onDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) {
        setDrag(null);
      }
    };

    const onDrop = (event: DragEvent) => {
      setDrag(null);
      if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) {
        return;
      }
      event.preventDefault();
      const files = [...event.dataTransfer.files];
      if (files.length > 0 && !isBlocked()) {
        latest.current.onFiles(files);
      }
    };

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [latest]);

  return drag;
};
