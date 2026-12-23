import { mergeAttributes } from "@tiptap/core";
import { Image } from "@tiptap/extension-image";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import type { ReactNodeViewProps } from "@tiptap/react";
import { useContext } from "react";

import { PhotoUploadOverlay } from "../PhotoUploadOverlay.tsx";
import { previewFile, removeImage } from "./editorImages.ts";
import { EditorUploadsContext } from "./editorUploads.ts";

/**
 * Images, inline as Markdown has them. One whose address `allowImage` refuses shows as its
 * description with a dashed edge rather than loading, and keeps its address, so the Markdown
 * stays as written. An image still uploading (a `blob:` address, local to the page) always
 * shows, dimmed under its ring until it's stored, or with Retry if it failed.
 */
export function imageNode(allowImage: ((src: string) => boolean) | undefined) {
  return Image.extend({
    renderHTML({ node, HTMLAttributes }) {
      const src = String(node.attrs["src"] ?? "");
      if (shows(src, allowImage)) {
        return ["img", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)];
      }
      return ["span", BLOCKED, altOf(node.attrs["alt"]) || "Image"];
    },
    addNodeView() {
      return ReactNodeViewRenderer(
        (props: ReactNodeViewProps) => <EditorImage {...props} allowImage={allowImage} />,
        { as: "span" },
      );
    },
  }).configure({ inline: true });
}

const BLOCKED = {
  "data-blocked-image": "",
  contenteditable: "false",
  title: "Images from this address aren’t shown",
};

function shows(src: string, allowImage: ((src: string) => boolean) | undefined): boolean {
  return !allowImage || src.startsWith("blob:") || allowImage(src);
}

function altOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function EditorImage({
  node,
  editor,
  allowImage,
}: ReactNodeViewProps & { allowImage: ((src: string) => boolean) | undefined }) {
  const uploads = useContext(EditorUploadsContext);
  const src = String(node.attrs["src"] ?? "");
  const alt = altOf(node.attrs["alt"]);
  const title = altOf(node.attrs["title"]) || undefined;
  if (!shows(src, allowImage)) {
    return (
      <NodeViewWrapper as="span" {...BLOCKED}>
        {alt || "Image"}
      </NodeViewWrapper>
    );
  }
  const image = <img src={src} alt={alt} title={title} />;
  const file = src.startsWith("blob:") ? previewFile(src) : undefined;
  const upload = file && uploads?.of(file);
  if (!upload || !uploads) {
    return <NodeViewWrapper as="span">{image}</NodeViewWrapper>;
  }
  return (
    <NodeViewWrapper as="span">
      <PhotoUploadOverlay
        upload={upload}
        onRetry={() => uploads.retry(upload.id)}
        onCancel={() => removeImage(editor.view, src, uploads)}
      >
        {image}
      </PhotoUploadOverlay>
    </NodeViewWrapper>
  );
}
