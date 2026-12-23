/**
 * The editor's images on their way to the app: a `useFileUploads` store a page holds, so its
 * Post button can wait for them (`UploadButton waits`), and the editor sends pasted, dropped, and
 * chosen images through. No editor code, so a page can hold it while TipTap loads lazily.
 */
import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import type { FileUploads, SendFileUpload } from "@graffiti/shared/upload/fileUploads.ts";
import { createContext } from "react";

import type { EditorImages } from "./editorImages.ts";
import { useMarkdownDefaults } from "./MarkdownProvider.tsx";

/** The store an editor's images send through, for the image views inside it. */
export const EditorUploadsContext = createContext<FileUploads | null>(null);

/** Where each image the editor sent was stored, for the editor to point its preview at. */
const stored = new WeakMap<File, string>();

/** Where an image the editor sent was stored, once it has been. */
export function storedImage(file: File): string | undefined {
  return stored.get(file);
}

/** A send that stores a file through `images` and keeps where it went, for the editor. */
export function sendEditorImage(images: EditorImages | undefined): SendFileUpload {
  return async (file, context) => {
    if (!images) {
      return "Images can’t be added here.";
    }
    stored.set(file, await images.upload(file, context));
    return null;
  };
}

/**
 * The store for an editor's images, sending through the provider's `images` (or `images`
 * given). Pass it to the editor as `uploads` and to Post as `<UploadButton uploads waits>`.
 */
export function useEditorUploads(images?: EditorImages | null): FileUploads {
  const provided = useMarkdownDefaults().images;
  return useFileUploads({
    send: sendEditorImage(images === undefined ? provided : (images ?? undefined)),
  });
}
