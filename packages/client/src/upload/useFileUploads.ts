import { createFileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import type { FileUploads, FileUploadsOptions } from "@graffiti/shared/upload/fileUploads.ts";
import { useEffect, useMemo, useState } from "react";

/**
 * Files sending from a component, and their whole state: each file's stage, bytes, and error,
 * every file together in `summary`, and `add`, `retry`, `remove`, and `clear`. Hand it to
 * `UploadButton`, `AttachmentChip`'s `upload`, `FileDropZone`, or `PhotoUploadOverlay`, so the
 * component keeps no flags of its own. `send` may change between renders; the latest is used.
 * Closing the tab while a file is sending asks first. Unmounting stops nothing: a panel that
 * closes lets its files finish.
 */
export function useFileUploads({ send, parallel }: FileUploadsOptions): FileUploads {
  const [store] = useState(() => createFileUploads({ send, parallel }));
  // Files start with the send the component rendered last.
  useEffect(() => store.setSend(send), [store, send]);
  // Not useSyncExternalStore: its changes render ahead of the page's other updates, so a button
  // waiting on the files (Post) could act before the page holds what they left (the editor's
  // Markdown with the stored image). Through state they render together.
  const [list, setList] = useState(store.list);
  useEffect(() => store.subscribe(() => setList(store.list)), [store]);
  const sending = store.summary.stage === "sending" || store.summary.stage === "saving";
  useEffect(() => {
    if (!sending) {
      return;
    }
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [sending]);
  // A new object whenever the list changes, so it can go in a dependency list.
  return useMemo(
    () => ({
      list,
      summary: store.summary,
      add: store.add,
      of: store.of,
      retry: store.retry,
      retryFailed: store.retryFailed,
      remove: store.remove,
      clear: store.clear,
      settled: store.settled,
      allSent: store.allSent,
      subscribe: store.subscribe,
    }),
    [list, store],
  );
}
