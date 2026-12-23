import type { FileUploadContext, FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
/**
 * Images in the editor: files pasted, dropped, or chosen from `/` are stored by the app and
 * inserted where they landed, and a pasted image address the app allows becomes the image
 * itself rather than a link. The app decides where files go and which addresses may show.
 */
import { Extension } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

import { storedImage } from "./editorUploads.ts";

export interface EditorImages {
  /**
   * Stores a file and resolves with the address to show it at, or rejects with an error whose
   * message people can read ("Images can be up to 10 MB."). Report bytes sent through
   * `context.progress` (`sendFile` does) and the image's ring counts them.
   */
  upload: (file: File, context: FileUploadContext) => Promise<string>;
  /**
   * Whether an image at this address may show. Any other shows as its description, and stays in
   * the Markdown as written.
   */
  allows: (src: string) => boolean;
  /** The file picker's `accept`, like `image/png,image/jpeg`. Any image by default. */
  accept?: string | undefined;
}

/** The images among pasted or dropped files. */
export function imageFiles(files: Iterable<File> | null | undefined): Array<File> {
  return [...(files ?? [])].filter((file) => file.type.startsWith("image/"));
}

/** Whether pasted text is the address of an image to show: allowed, with an image's extension. */
export function isImageAddress(text: string, allows: (src: string) => boolean): boolean {
  const trimmed = text.trim();
  if (!/^https?:\/\/\S+$/i.test(trimmed) || !URL.canParse(trimmed)) {
    return false;
  }
  return /\.(png|jpe?g|gif|webp|avif)$/i.test(new URL(trimmed).pathname) && allows(trimmed);
}

/** A file's name without its extension, as a stand-in description. */
export function imageAlt(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]+$/i, "").trim();
}

/** The file each image still uploading shows from, by its `blob:` address. */
const previews = new Map<string, File>();

/** Files an editor put in its document as images, which are the ones it answers for. */
const inserted = new WeakSet<File>();

/** The file an image still uploading shows from, for its ring. */
export function previewFile(src: string): File | undefined {
  return previews.get(src);
}

/**
 * Inserts each file as an image at `pos`, shown from the file itself while it sends through
 * `uploads`, dimmed under its ring, and then from where the app stored it (`placeStoredImages`).
 * One that fails stays, with Retry. While uploading, an image's address is a `blob:` one, which
 * the Markdown leaves out, so a document saved midway never holds it; Post waits on `uploads`.
 */
export function insertImages(
  view: EditorView,
  pos: number,
  files: ReadonlyArray<File>,
  uploads: Pick<FileUploads, "add">,
): void {
  const type = view.state.schema.nodes["image"];
  if (!type || files.length === 0) {
    return;
  }
  const nodes = files.map((file) => {
    const src = URL.createObjectURL(file);
    previews.set(src, file);
    inserted.add(file);
    return type.create({ src, alt: imageAlt(file.name) });
  });
  // Added first, so the document never shows an image `matchUploads` would take for a new one.
  void uploads.add(files);
  view.dispatch(view.state.tr.insert(pos, nodes).scrollIntoView());
}

/**
 * Makes `uploads` hold the images the document does: one deleted from the text stops uploading and
 * leaves, so a failed one no longer keeps Post on Retry, and one that undo brings back is sent
 * again. Run on every change and when an editor starts, since a store outlives its editor.
 */
export function matchUploads(view: EditorView, uploads: FileUploads): void {
  const shown = new Set<File>();
  view.state.doc.descendants((node) => {
    const file = node.type.name === "image" && previews.get(String(node.attrs["src"] ?? ""));
    if (file) {
      shown.add(file);
    }
  });
  for (const { id, file } of uploads.list) {
    if (inserted.has(file) && !shown.has(file)) {
      uploads.remove(id);
    }
  }
  const back = [...shown].filter((file) => !uploads.of(file));
  if (back.length > 0) {
    void uploads.add(back);
  }
}

/**
 * Points each image in the document that has finished uploading at where it was stored, and
 * takes it out of `uploads`. Run whenever `uploads` changes.
 */
export function placeStoredImages(view: EditorView, uploads: FileUploads): void {
  const done: Array<[string, File, string]> = [];
  view.state.doc.descendants((node) => {
    const src = node.type.name === "image" ? String(node.attrs["src"] ?? "") : "";
    const file = previews.get(src);
    const stored = file && storedImage(file);
    if (file && stored) {
      done.push([src, file, stored]);
    }
  });
  for (const [src, file, stored] of done) {
    previews.delete(src);
    replaceImage(view, src, stored);
    URL.revokeObjectURL(src);
    const upload = uploads.of(file);
    if (upload) {
      uploads.remove(upload.id);
    }
  }
}

/** Takes an image out of the document and stops its upload: its Cancel. */
export function removeImage(view: EditorView, src: string, uploads: FileUploads): void {
  const file = previews.get(src);
  const upload = file && uploads.of(file);
  if (upload) {
    uploads.remove(upload.id);
  }
  previews.delete(src);
  replaceImage(view, src, null);
  URL.revokeObjectURL(src);
}

/** Points every image at `from` to `to`, or deletes them when `to` is null. */
function replaceImage(view: EditorView, from: string, to: string | null): void {
  if (view.isDestroyed) {
    return;
  }
  const found: Array<number> = [];
  view.state.doc.descendants((node, pos) => {
    if (node.type.name === "image" && node.attrs["src"] === from) {
      found.push(pos);
    }
  });
  if (found.length === 0) {
    return;
  }
  const tr = view.state.tr;
  // Last first, so deleting one doesn't move the others.
  for (const pos of found.reverse()) {
    if (to === null) {
      tr.delete(pos, pos + 1);
    } else {
      tr.setNodeAttribute(pos, "src", to);
    }
  }
  // Finishing an upload isn't a step to undo; undoing the insert takes the image out.
  view.dispatch(tr.setMeta("addToHistory", false));
}

/** Opens the file picker and inserts the images chosen at the cursor. */
export function chooseImages(
  editor: Editor,
  images: EditorImages,
  uploads: Pick<FileUploads, "add">,
): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = images.accept ?? "image/*";
  input.multiple = true;
  input.addEventListener("change", () => {
    insertImages(editor.view, editor.state.selection.from, imageFiles(input.files), uploads);
  });
  input.click();
}

/** Pasting and dropping images: before the editor's own paste handling, which reads text. */
export function editorImages({
  images,
  uploads,
}: {
  images: EditorImages;
  uploads: Pick<FileUploads, "add">;
}) {
  return Extension.create({
    name: "editorImages",
    priority: 110,
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey("editorImages"),
          props: {
            handlePaste: (view, event) => {
              const files = imageFiles(event.clipboardData?.files);
              if (files.length > 0) {
                const { from } = view.state.selection;
                view.dispatch(view.state.tr.deleteSelection());
                insertImages(view, from, files, uploads);
                return true;
              }
              const text = event.clipboardData?.getData("text/plain") ?? "";
              const type = view.state.schema.nodes["image"];
              if (type && isImageAddress(text, images.allows)) {
                view.dispatch(
                  view.state.tr.replaceSelectionWith(type.create({ src: text.trim() })),
                );
                return true;
              }
              return false;
            },
            handleDrop: (view, event, _slice, moved) => {
              const files = imageFiles(event.dataTransfer?.files);
              if (moved || files.length === 0) {
                return false;
              }
              event.preventDefault();
              const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
              insertImages(view, at?.pos ?? view.state.selection.from, files, uploads);
              return true;
            },
          },
        }),
      ];
    },
  });
}
